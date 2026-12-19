-- Әр оқушының жеке PIN-коды. Сынып құпиясөзін білген бала енді досының атынан кіре алмайды.
-- Қатарынан 5 рет қате терілсе, сол оқушының кіруі 15 минутқа тоқтайды.

set check_function_bodies = off;

alter table public.students add column if not exists last_login_at timestamptz;

create table if not exists public.student_pins (
  student_id uuid primary key references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  pin text not null check (pin ~ '^[0-9]{4}$'),
  updated_at timestamptz not null default now()
);

alter table public.student_pins enable row level security;
grant select on public.student_pins to authenticated;

-- PIN-ді тек сол сыныптың мұғалімі көреді. Оқушыға мүлде берілмейді.
drop policy if exists "student_pins_select_teacher" on public.student_pins;
create policy "student_pins_select_teacher"
on public.student_pins for select to authenticated
using (private.is_teacher_of_class(class_id));

create table if not exists private.login_failures (
  id bigserial primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists login_failures_student_idx on private.login_failures(student_id, created_at);
alter table private.login_failures enable row level security;

create or replace function private.new_pin()
returns text
language sql
volatile
set search_path = public, extensions, pg_temp
as $$
  select lpad(
    ((get_byte(b, 0) * 256 + get_byte(b, 1)) % 10000)::text,
    4,
    '0'
  )
  from (select extensions.gen_random_bytes(2) as b) r;
$$;

create or replace function private.trg_student_pin()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.student_pins (student_id, class_id, pin)
  values (new.id, new.class_id, private.new_pin())
  on conflict (student_id) do nothing;
  return null;
end;
$$;

drop trigger if exists students_pin_after_insert on public.students;
create trigger students_pin_after_insert
after insert on public.students
for each row execute function private.trg_student_pin();

-- Бұрын тіркелген оқушыларға да код береміз.
insert into public.student_pins (student_id, class_id, pin)
select s.id, s.class_id, private.new_pin()
from public.students s
on conflict (student_id) do nothing;

-- Ескі кіру жолы жабылады. Енді PIN міндетті.
drop function if exists public.student_login(uuid, uuid, text);

create or replace function public.student_login(
  p_class_id uuid,
  p_student_id uuid,
  p_code text,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_student public.students%rowtype;
  v_hash text;
  v_pin text;
  v_failures integer;
begin
  if not private.is_anonymous_user() then
    raise exception 'Оқушы кіруі үшін анонимді сессия қажет.';
  end if;

  select s.* into v_student
  from public.students s
  where s.id = p_student_id and s.class_id = p_class_id;
  if not found then
    raise exception 'Оқушы тізімде табылмады.';
  end if;
  if v_student.blocked then
    raise exception 'Бұл оқушы уақытша бұғатталған.';
  end if;

  select count(*) into v_failures
  from private.login_failures f
  where f.student_id = p_student_id
    and f.created_at > now() - interval '15 minutes';
  if v_failures >= 5 then
    return jsonb_build_object(
      'error',
      'Код бірнеше рет қате терілді. 15 минуттан соң қайта көр немесе мұғалімнен жаңа код сұра.'
    );
  end if;

  select cs.code_hash into v_hash from public.class_secrets cs where cs.class_id = p_class_id;
  select sp.pin into v_pin from public.student_pins sp where sp.student_id = p_student_id;

  if v_hash is null or extensions.crypt(btrim(coalesce(p_code, '')), v_hash) <> v_hash then
    insert into private.login_failures (student_id) values (p_student_id);
    return jsonb_build_object('error', 'Сыныптың құпиясөзі дұрыс емес.');
  end if;

  if v_pin is null or btrim(coalesce(p_pin, '')) <> v_pin then
    insert into private.login_failures (student_id) values (p_student_id);
    return jsonb_build_object('error', 'Жеке PIN-код дұрыс емес. Оны мұғалімнен сұра.');
  end if;

  delete from private.login_failures where student_id = p_student_id;
  update public.students set last_login_at = now() where id = p_student_id;

  insert into public.student_sessions (auth_uid, student_id)
  values (auth.uid(), p_student_id)
  on conflict (auth_uid)
  do update set student_id = excluded.student_id, created_at = now();

  return jsonb_build_object('studentId', v_student.id, 'classId', v_student.class_id);
end;
$$;

-- Мұғалім баланың кодын жаңартады. Ескі код бірден жарамсыз болады, бала барлық құрылғыдан шығады.
create or replace function public.teacher_reset_pin(p_student_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_class uuid;
  v_pin text := private.new_pin();
begin
  select class_id into v_class from public.students where id = p_student_id;
  if v_class is null or not private.is_teacher_of_class(v_class) then
    raise exception 'Бұл оқушы сіздің сыныбыңызға жатпайды.';
  end if;
  insert into public.student_pins (student_id, class_id, pin, updated_at)
  values (p_student_id, v_class, v_pin, now())
  on conflict (student_id) do update set pin = excluded.pin, updated_at = now();
  delete from private.login_failures where student_id = p_student_id;
  delete from public.student_sessions where student_id = p_student_id;
  return v_pin;
end;
$$;

revoke all on function public.student_login(uuid, uuid, text, text) from public, anon;
revoke all on function public.teacher_reset_pin(uuid) from public, anon;
grant execute on function public.student_login(uuid, uuid, text, text) to authenticated;
grant execute on function public.teacher_reset_pin(uuid) to authenticated;

-- PIN қосылған соң бұрынғы ортақ кодпен кірген балалардың сессиясы жабылады.
delete from public.student_sessions;
