-- Платформа енді қағаз кітапқа арналған трекер.
-- EPUB кітаптар алынып тасталады, оқушыға тапсырма жазбалары қосылады,
-- мұғалім оқушыны өшіре алады, ал жүйе иесіне жеке әкімші беті ашылады.

set check_function_bodies = off;

-- 1. EPUB кітаптардан арылу
drop trigger if exists classes_builtin_books on public.classes;
drop function if exists private.trg_class_builtin_books();
drop function if exists private.add_builtin_books(uuid);
delete from public.books where epub_path like 'builtin:%';
alter table public.books alter column epub_path drop not null;
update public.books set epub_path = null;

-- 2. Тапсырма жазбалары (инсайт, жаңа сөз, дәйексөз, сұрақ, хат, басқа соңы, қысқа мазмұн)
create table if not exists public.reading_notes (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  kind text not null
    check (kind in ('insight', 'word', 'quote', 'question', 'letter', 'ending', 'summary')),
  book_title text not null default '' check (char_length(book_title) <= 160),
  body text not null check (char_length(btrim(body)) between 3 and 1500),
  created_at timestamptz not null default now()
);

create index if not exists reading_notes_student_idx on public.reading_notes(student_id, kind);
create index if not exists reading_notes_class_idx on public.reading_notes(class_id);

alter table public.reading_notes enable row level security;
grant select, insert, delete on public.reading_notes to authenticated;

drop policy if exists "reading_notes_select_own_or_teacher" on public.reading_notes;
create policy "reading_notes_select_own_or_teacher"
on public.reading_notes for select to authenticated
using (student_id = private.current_student_id() or private.is_teacher_of_class(class_id));

drop policy if exists "reading_notes_insert_own" on public.reading_notes;
create policy "reading_notes_insert_own"
on public.reading_notes for insert to authenticated
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
);

drop policy if exists "reading_notes_delete_own" on public.reading_notes;
create policy "reading_notes_delete_own"
on public.reading_notes for delete to authenticated
using (student_id = private.current_student_id());

create or replace function private.trg_note_xp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform private.add_xp(new.student_id, 1);
  return new;
end;
$$;

drop trigger if exists reading_notes_xp on public.reading_notes;
create trigger reading_notes_xp
after insert on public.reading_notes
for each row execute function private.trg_note_xp();

-- 3. Мұғалім оқушыны өшіре алады
grant delete on public.students to authenticated;
drop policy if exists "students_delete_teacher" on public.students;
create policy "students_delete_teacher"
on public.students for delete to authenticated
using (private.is_teacher_of_class(class_id));

create or replace function private.trg_student_after_delete()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform private.recalc_class_leaves(old.class_id);
  return null;
end;
$$;

drop trigger if exists students_leaves_after_delete on public.students;
create trigger students_leaves_after_delete
after delete on public.students
for each row execute function private.trg_student_after_delete();

-- 4. Жүйе иесі (әкімші)
create table if not exists private.admin_emails (
  email text primary key
);

create table if not exists private.app_settings (
  id boolean primary key default true check (id),
  signup_open boolean not null default true
);
insert into private.app_settings (id) values (true) on conflict do nothing;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select private.is_real_user()
     and exists (
       select 1 from private.admin_emails a
       where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
     );
$$;

create or replace function public.admin_is()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select private.is_admin();
$$;

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  result jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'signupOpen', (select signup_open from private.app_settings limit 1),
    'totals', jsonb_build_object(
      'teachers', (select count(*) from auth.users u where not coalesce(u.is_anonymous, false)),
      'classes', (select count(*) from public.classes),
      'students', (select count(*) from public.students),
      'readingEntries', (select count(*) from public.reading_entries),
      'reviews', (select count(*) from public.reviews),
      'notes', (select count(*) from public.reading_notes),
      'finishedBooks', (select count(*) from public.book_progress where completed_at is not null)
    ),
    'teachers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', u.id,
        'email', u.email,
        'name', coalesce(u.raw_user_meta_data ->> 'full_name', ''),
        'createdAt', u.created_at,
        'lastSignInAt', u.last_sign_in_at,
        'blocked', coalesce(u.banned_until > now(), false),
        'classCount', (select count(*) from public.classes c where c.teacher_id = u.id),
        'studentCount', (
          select count(*) from public.students s
          join public.classes c on c.id = s.class_id
          where c.teacher_id = u.id
        )
      ) order by u.created_at desc)
      from auth.users u
      where not coalesce(u.is_anonymous, false)
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create or replace function public.admin_set_teacher_blocked(p_user_id uuid, p_blocked boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Өз аккаунтыңызды бұғаттай алмайсыз.';
  end if;
  update auth.users
  set banned_until = case when p_blocked then 'infinity'::timestamptz else null end
  where id = p_user_id and not coalesce(is_anonymous, false);
  if p_blocked then
    delete from auth.sessions where user_id = p_user_id;
    delete from auth.refresh_tokens where user_id = p_user_id::text;
  end if;
end;
$$;

create or replace function public.admin_delete_teacher(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Өз аккаунтыңызды өшіре алмайсыз.';
  end if;
  delete from auth.users where id = p_user_id and not coalesce(is_anonymous, false);
end;
$$;

create or replace function public.admin_set_signup_open(p_open boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update private.app_settings set signup_open = p_open;
end;
$$;

revoke all on function public.admin_overview() from public, anon;
revoke all on function public.admin_set_teacher_blocked(uuid, boolean) from public, anon;
revoke all on function public.admin_delete_teacher(uuid) from public, anon;
revoke all on function public.admin_set_signup_open(boolean) from public, anon;
grant execute on function public.admin_is() to authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_set_teacher_blocked(uuid, boolean) to authenticated;
grant execute on function public.admin_delete_teacher(uuid) to authenticated;
grant execute on function public.admin_set_signup_open(boolean) to authenticated;

-- Тіркелу жабық тұрса, жаңа мұғалім аккаунты ашылмайды.
-- Оқушылардың анонимді кіруіне бұл әсер етпейді.
create or replace function private.trg_guard_signup()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(new.is_anonymous, false) then
    return new;
  end if;
  if exists (select 1 from private.admin_emails a where a.email = lower(coalesce(new.email, ''))) then
    return new;
  end if;
  if not coalesce((select signup_open from private.app_settings limit 1), true) then
    raise exception 'signup_closed';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_teacher_signup on auth.users;
create trigger guard_teacher_signup
before insert on auth.users
for each row execute function private.trg_guard_signup();

-- Әкімші поштасы бұл файлда жазылмайды.
-- Оны Supabase SQL Editor арқылы бөлек қосыңыз:
-- insert into private.admin_emails (email) values ('сіздің@пошта');
