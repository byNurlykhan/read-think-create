-- Тест жүйесі. Мұғалім сұрақ жазады, оқушы тапсырады.
-- Дұрыс жауап оқушыға ешқашан жіберілмейді, тексеру дерекқордың ішінде жүреді.

set check_function_bodies = off;

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  book_title text not null default '' check (char_length(book_title) <= 160),
  -- [{ "text": "...", "options": ["...", "..."], "correct": 0 }]
  questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quizzes_class_idx on public.quizzes(class_id);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  answers jsonb not null default '[]'::jsonb,
  score integer not null check (score >= 0),
  total integer not null check (total >= 0),
  xp_awarded integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists quiz_attempts_student_idx on public.quiz_attempts(student_id);
create index if not exists quiz_attempts_class_idx on public.quiz_attempts(class_id);

alter table public.quizzes enable row level security;
alter table public.quiz_attempts enable row level security;

-- Мұғалім өз сыныбының тестін толық басқарады. Оқушы кестені тікелей оқымайды.
grant select, insert, update, delete on public.quizzes to authenticated;
grant select on public.quiz_attempts to authenticated;

drop policy if exists "quizzes_teacher_all" on public.quizzes;
create policy "quizzes_teacher_all"
on public.quizzes for all to authenticated
using (private.is_teacher_of_class(class_id))
with check (private.is_teacher_of_class(class_id));

drop policy if exists "quiz_attempts_select_own_or_teacher" on public.quiz_attempts;
create policy "quiz_attempts_select_own_or_teacher"
on public.quiz_attempts for select to authenticated
using (student_id = private.current_student_id() or private.is_teacher_of_class(class_id));

-- Оқушыға тест сұрақтары дұрыс жауапсыз беріледі.
create or replace function public.student_quizzes()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id,
    'classId', q.class_id,
    'title', q.title,
    'bookTitle', q.book_title,
    'createdAt', q.created_at,
    'updatedAt', q.updated_at,
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'text', item ->> 'text',
        'options', item -> 'options'
      ) order by ord), '[]'::jsonb)
      from jsonb_array_elements(q.questions) with ordinality as e(item, ord)
    )
  ) order by q.created_at desc), '[]'::jsonb)
  from public.quizzes q
  where q.class_id = private.current_class_id();
$$;

-- Жауапты тексеріп, нәтижені сақтайды. Ұпай тек алғашқы талпыныста беріледі.
create or replace function public.submit_quiz(p_quiz_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_student uuid := private.current_student_id();
  v_class uuid := private.current_class_id();
  v_quiz public.quizzes%rowtype;
  v_total integer;
  v_score integer := 0;
  v_xp integer := 0;
  i integer;
begin
  if v_student is null then
    raise exception 'Оқушы сессиясы табылмады.';
  end if;
  select * into v_quiz from public.quizzes where id = p_quiz_id and class_id = v_class;
  if not found then
    raise exception 'Тест табылмады.';
  end if;
  v_total := jsonb_array_length(v_quiz.questions);
  for i in 0 .. v_total - 1 loop
    if (p_answers ->> i) is not null
       and (p_answers ->> i)::int = (v_quiz.questions -> i ->> 'correct')::int then
      v_score := v_score + 1;
    end if;
  end loop;
  if not exists (
    select 1 from public.quiz_attempts where quiz_id = p_quiz_id and student_id = v_student
  ) then
    v_xp := v_score;
    if v_xp > 0 then
      perform private.add_xp(v_student, v_xp);
    end if;
  end if;
  insert into public.quiz_attempts (quiz_id, class_id, student_id, answers, score, total, xp_awarded)
  values (p_quiz_id, v_class, v_student, coalesce(p_answers, '[]'::jsonb), v_score, v_total, v_xp);
  return jsonb_build_object('score', v_score, 'total', v_total, 'xp', v_xp);
end;
$$;

revoke all on function public.student_quizzes() from public, anon;
revoke all on function public.submit_quiz(uuid, jsonb) from public, anon;
grant execute on function public.student_quizzes() to authenticated;
grant execute on function public.submit_quiz(uuid, jsonb) to authenticated;
