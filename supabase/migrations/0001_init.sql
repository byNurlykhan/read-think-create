-- ============================================================
-- READ – THINK – CREATE
-- Supabase (PostgreSQL) schema, security and storage
-- ============================================================


-- SQL функциялары өзінен кейін жасалатын кестелерге сілтейді.
set check_function_bodies = off;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ------------------------------------------------------------
-- Private helpers used by RLS and security-definer RPCs
-- ------------------------------------------------------------

create or replace function private.is_real_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(auth.role(), '') = 'authenticated'
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false;
$$;

create or replace function private.is_anonymous_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(auth.role(), '') = 'authenticated'
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = true;
$$;

create or replace function private.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select ss.student_id
  from public.student_sessions ss
  join public.students s on s.id = ss.student_id
  where ss.auth_uid = auth.uid()
    and not s.blocked
  limit 1;
$$;

create or replace function private.current_class_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.class_id
  from public.students s
  where s.id = private.current_student_id();
$$;

create or replace function private.is_teacher_of_class(target_class uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.classes c
    where c.id = target_class
      and c.teacher_id = auth.uid()
      and private.is_real_user()
  );
$$;

grant execute on function private.is_real_user() to authenticated;
grant execute on function private.is_anonymous_user() to authenticated;
grant execute on function private.current_student_id() to authenticated;
grant execute on function private.current_class_id() to authenticated;
grant execute on function private.is_teacher_of_class(uuid) to authenticated;

-- ------------------------------------------------------------
-- Tables
-- ------------------------------------------------------------

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  goal_books integer not null default 20 check (goal_books between 1 and 200),
  leaf_count integer not null default 0 check (leaf_count >= 0),
  created_at timestamptz not null default now()
);

create table public.class_secrets (
  class_id uuid primary key references public.classes(id) on delete cascade,
  code_hash text not null,
  updated_at timestamptz not null default now()
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 80),
  blocked boolean not null default false,
  avatar jsonb not null default
    '{"hair":"hair-1","eyes":"eyes-1","clothes":"clothes-1","hat":"none","accessory":"none"}'::jsonb,
  xp integer not null default 0 check (xp >= 0),
  created_at timestamptz not null default now()
);

create index students_class_idx on public.students(class_id);
create unique index students_class_name_unique
  on public.students (class_id, lower(btrim(full_name)));

create table public.student_sessions (
  auth_uid uuid primary key references auth.users(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index student_sessions_student_idx on public.student_sessions(student_id);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  author text not null check (char_length(btrim(author)) between 2 and 100),
  pages integer not null check (pages between 1 and 5000),
  genre text not null default 'story'
    check (genre in ('fairy', 'poem', 'story', 'adventure', 'science', 'history', 'other')),
  description text not null default '',
  cover_color text not null default '#2F54EB',
  epub_path text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index books_class_idx on public.books(class_id);

create table public.reading_entries (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  author text not null check (char_length(btrim(author)) between 2 and 100),
  pages integer not null check (pages between 1 and 5000),
  genre text not null
    check (genre in ('fairy', 'poem', 'story', 'adventure', 'science', 'history', 'other')),
  answers jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  xp_awarded integer not null default 0 check (xp_awarded >= 0),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index reading_entries_class_idx on public.reading_entries(class_id, status);
create index reading_entries_student_idx on public.reading_entries(student_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  book_id uuid references public.books(id) on delete set null,
  book_title text not null default '',
  title text not null check (char_length(btrim(title)) between 3 and 120),
  body text not null check (char_length(btrim(body)) between 20 and 3000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  typing_stats jsonb,
  xp_awarded integer not null default 0 check (xp_awarded >= 0),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index reviews_class_idx on public.reviews(class_id, status);
create index reviews_student_idx on public.reviews(student_id);

create table public.review_reactions (
  review_id uuid not null references public.reviews(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  kind text not null check (kind in ('like', 'think', 'want_read')),
  created_at timestamptz not null default now(),
  primary key (review_id, student_id, kind)
);

create index review_reactions_review_idx on public.review_reactions(review_id);

create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  caption text not null check (char_length(btrim(caption)) between 2 and 120),
  storage_path text not null unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  warning_ack boolean not null default true,
  xp_awarded integer not null default 0 check (xp_awarded >= 0),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index media_items_class_idx on public.media_items(class_id, status);
create index media_items_student_idx on public.media_items(student_id);

create table public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  date date not null,
  minutes integer not null default 0 check (minutes between 0 and 600),
  pages integer not null default 0 check (pages between 0 and 500),
  mood integer check (mood between 1 and 5),
  xp_awarded integer not null default 0 check (xp_awarded >= 0),
  updated_at timestamptz not null default now(),
  unique (student_id, date)
);

create index daily_logs_class_date_idx on public.daily_logs(class_id, date);
create index daily_logs_student_idx on public.daily_logs(student_id, date);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 80),
  created_at timestamptz not null default now()
);

create index habits_student_idx on public.habits(student_id);

create table public.habit_checks (
  habit_id uuid not null references public.habits(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now(),
  primary key (habit_id, date)
);

create index habit_checks_student_idx on public.habit_checks(student_id, date);

create table public.weekly_tasks (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  week_start date not null,
  prompt text not null check (char_length(btrim(prompt)) between 5 and 300),
  created_at timestamptz not null default now(),
  unique (class_id, week_start)
);

create table public.weekly_responses (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  week_start date not null,
  prompt text not null check (char_length(btrim(prompt)) between 5 and 300),
  body text not null check (char_length(btrim(body)) between 10 and 1500),
  xp_awarded integer not null default 0 check (xp_awarded >= 0),
  created_at timestamptz not null default now(),
  unique (student_id, week_start)
);

create index weekly_responses_class_idx on public.weekly_responses(class_id, week_start);

create table public.book_progress (
  student_id uuid not null references public.students(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  percent numeric(5, 2) not null default 0 check (percent between 0 and 100),
  cfi text,
  bookmarks jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (student_id, book_id)
);

create index book_progress_book_idx on public.book_progress(book_id);

create table public.ulan_articles (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  book_id uuid references public.books(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 140),
  body text not null check (char_length(btrim(body)) between 50 and 5000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  submitted_to_ulan_at timestamptz
);

create index ulan_articles_class_idx on public.ulan_articles(class_id, status);
create index ulan_articles_student_idx on public.ulan_articles(student_id);

-- ------------------------------------------------------------
-- XP / leaf counters (all point changes are controlled server-side)
-- ------------------------------------------------------------

create or replace function private.add_xp(target_student uuid, delta integer)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.students
  set xp = greatest(0, xp + delta)
  where id = target_student;
$$;

create or replace function private.recalc_class_leaves(target_class uuid)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.classes c
  set leaf_count =
    (
      select count(*)::integer
      from public.reading_entries e
      where e.class_id = target_class
        and e.status = 'approved'
    )
    +
    (
      select count(*)::integer
      from public.book_progress bp
      join public.books b on b.id = bp.book_id
      where b.class_id = target_class
        and bp.completed_at is not null
    )
  where c.id = target_class;
$$;

create or replace function private.trg_entry_xp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_new integer;
  v_old integer;
begin
  v_new := case
    when new.status = 'approved' then 5 + least(15, new.pages / 20)
    else 0
  end;
  if tg_op = 'UPDATE' then
    v_old := coalesce(old.xp_awarded, 0);
  else
    v_old := 0;
  end if;
  new.xp_awarded := v_new;
  if v_new <> v_old then
    perform private.add_xp(new.student_id, v_new - v_old);
  end if;
  return new;
end;
$$;

create trigger reading_entries_xp
before insert or update on public.reading_entries
for each row execute function private.trg_entry_xp();

create or replace function private.trg_entry_leaves()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    perform private.recalc_class_leaves(old.class_id);
  else
    perform private.recalc_class_leaves(new.class_id);
    if tg_op = 'UPDATE' and old.class_id is distinct from new.class_id then
      perform private.recalc_class_leaves(old.class_id);
    end if;
  end if;
  return null;
end;
$$;

create trigger reading_entries_leaves
after insert or update or delete on public.reading_entries
for each row execute function private.trg_entry_leaves();

create or replace function private.trg_review_xp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_words integer;
  v_new integer;
  v_old integer;
begin
  v_words := coalesce(
    array_length(regexp_split_to_array(btrim(new.body), '[[:space:]]+'), 1),
    0
  );
  v_new := case
    when new.status = 'approved' then 5 + least(10, v_words / 30)
    else 0
  end;
  if tg_op = 'UPDATE' then
    v_old := coalesce(old.xp_awarded, 0);
  else
    v_old := 0;
  end if;
  new.xp_awarded := v_new;
  if v_new <> v_old then
    perform private.add_xp(new.student_id, v_new - v_old);
  end if;
  return new;
end;
$$;

create trigger reviews_xp
before insert or update on public.reviews
for each row execute function private.trg_review_xp();

create or replace function private.trg_media_xp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_new integer;
  v_old integer;
begin
  v_new := case when new.status = 'approved' then 10 else 0 end;
  if tg_op = 'UPDATE' then
    v_old := coalesce(old.xp_awarded, 0);
  else
    v_old := 0;
  end if;
  new.xp_awarded := v_new;
  if v_new <> v_old then
    perform private.add_xp(new.student_id, v_new - v_old);
  end if;
  return new;
end;
$$;

create trigger media_items_xp
before insert or update on public.media_items
for each row execute function private.trg_media_xp();

create or replace function private.trg_daily_xp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_new integer;
  v_old integer;
begin
  v_new := case
    when new.pages > 0 then least(10, greatest(1, new.pages / 10))
    else 0
  end;
  if tg_op = 'UPDATE' then
    v_old := coalesce(old.xp_awarded, 0);
  else
    v_old := 0;
  end if;
  new.xp_awarded := v_new;
  if v_new <> v_old then
    perform private.add_xp(new.student_id, v_new - v_old);
  end if;
  return new;
end;
$$;

create trigger daily_logs_xp
before insert or update on public.daily_logs
for each row execute function private.trg_daily_xp();

create or replace function private.trg_progress_xp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if old.completed_at is not null then
      -- A finished book keeps its 100% mark when it is opened again.
      new.percent := greatest(old.percent, new.percent);
      new.completed_at := old.completed_at;
    elsif new.percent >= 100 then
      new.completed_at := coalesce(new.completed_at, now());
      perform private.add_xp(new.student_id, 10);
    else
      new.completed_at := null;
    end if;
  else
    if new.percent >= 100 then
      new.completed_at := coalesce(new.completed_at, now());
      perform private.add_xp(new.student_id, 10);
    else
      new.completed_at := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger book_progress_xp
before insert or update on public.book_progress
for each row execute function private.trg_progress_xp();

create or replace function private.trg_progress_leaves()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_class uuid;
begin
  if tg_op = 'DELETE' then
    select b.class_id into v_class from public.books b where b.id = old.book_id;
    if v_class is not null then
      perform private.recalc_class_leaves(v_class);
    end if;
  else
    select b.class_id into v_class from public.books b where b.id = new.book_id;
    if v_class is not null then
      perform private.recalc_class_leaves(v_class);
    end if;
  end if;
  return null;
end;
$$;

create trigger book_progress_leaves
after insert or update or delete on public.book_progress
for each row execute function private.trg_progress_leaves();

create or replace function private.trg_book_after_delete()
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

create trigger books_leaves_after_delete
after delete on public.books
for each row execute function private.trg_book_after_delete();

create or replace function private.trg_weekly_xp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  new.xp_awarded := 5;
  perform private.add_xp(new.student_id, 5);
  return new;
end;
$$;

create trigger weekly_responses_xp
before insert on public.weekly_responses
for each row execute function private.trg_weekly_xp();

create or replace function private.trg_student_blocked()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.blocked then
    delete from public.student_sessions where student_id = new.id;
  end if;
  return null;
end;
$$;

create trigger students_blocked_sessions
after update of blocked on public.students
for each row execute function private.trg_student_blocked();

-- ------------------------------------------------------------
-- Public RPCs
-- ------------------------------------------------------------

create or replace function public.login_options()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'students', coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', s.id,
                'fullName', s.full_name,
                'blocked', s.blocked
              )
              order by s.full_name
            )
            from public.students s
            where s.class_id = c.id
          ),
          '[]'::jsonb
        )
      )
      order by c.name
    ),
    '[]'::jsonb
  )
  from public.classes c;
$$;

revoke all on function public.login_options() from public, anon;
grant execute on function public.login_options() to authenticated;

create or replace function public.student_login(
  p_class_id uuid,
  p_student_id uuid,
  p_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_student public.students%rowtype;
  v_hash text;
begin
  if not private.is_anonymous_user() then
    raise exception 'Оқушы кіруі үшін анонимді сессия қажет.';
  end if;

  select s.*
  into v_student
  from public.students s
  where s.id = p_student_id
    and s.class_id = p_class_id;

  if not found then
    raise exception 'Оқушы тізімде табылмады.';
  end if;

  if v_student.blocked then
    raise exception 'Бұл оқушы уақытша бұғатталған.';
  end if;

  select cs.code_hash
  into v_hash
  from public.class_secrets cs
  where cs.class_id = p_class_id;

  if v_hash is null or extensions.crypt(btrim(p_code), v_hash) <> v_hash then
    raise exception 'Сыныптың құпиясөзі дұрыс емес.';
  end if;

  insert into public.student_sessions (auth_uid, student_id)
  values (auth.uid(), p_student_id)
  on conflict (auth_uid)
  do update set student_id = excluded.student_id, created_at = now();

  return jsonb_build_object(
    'studentId', v_student.id,
    'classId', v_student.class_id
  );
end;
$$;

revoke all on function public.student_login(uuid, uuid, text) from public, anon;
grant execute on function public.student_login(uuid, uuid, text) to authenticated;

create or replace function public.student_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_student_id uuid;
  v_result jsonb;
begin
  v_student_id := private.current_student_id();
  if v_student_id is null then
    raise exception 'Оқушы сессиясы табылмады. Қайта кіріңіз.';
  end if;

  select jsonb_build_object(
    'student', jsonb_build_object(
      'id', s.id,
      'classId', s.class_id,
      'fullName', s.full_name,
      'avatar', s.avatar,
      'xp', s.xp,
      'blocked', s.blocked,
      'createdAt', s.created_at
    ),
    'classInfo', jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'teacherId', c.teacher_id,
      'goalBooks', c.goal_books,
      'leafCount', c.leaf_count,
      'createdAt', c.created_at
    ),
    'classmates', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', s2.id,
            'fullName', s2.full_name,
            'avatar', s2.avatar,
            'xp', s2.xp
          )
          order by s2.full_name
        )
        from public.students s2
        where s2.class_id = s.class_id
      ),
      '[]'::jsonb
    )
  )
  into v_result
  from public.students s
  join public.classes c on c.id = s.class_id
  where s.id = v_student_id;

  return v_result;
end;
$$;

revoke all on function public.student_me() from public, anon;
grant execute on function public.student_me() to authenticated;

create or replace function public.teacher_create_class(
  p_name text,
  p_code text,
  p_goal_books integer default 20
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_code text := btrim(coalesce(p_code, ''));
begin
  if not private.is_real_user() then
    raise exception 'Тек мұғалім тіркелгісі сынып құра алады.';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'Сынып атауы 1–80 таңба болуы керек.';
  end if;
  if char_length(v_code) < 4 or char_length(v_code) > 64 then
    raise exception 'Сынып құпиясөзі кемінде 4 таңба болуы керек.';
  end if;
  if p_goal_books is null or p_goal_books < 1 or p_goal_books > 200 then
    raise exception 'Мақсат 1–200 жапырақ аралығында болуы керек.';
  end if;

  insert into public.classes (teacher_id, name, goal_books)
  values (auth.uid(), v_name, p_goal_books)
  returning id into v_id;

  insert into public.class_secrets (class_id, code_hash)
  values (v_id, extensions.crypt(v_code, extensions.gen_salt('bf', 10)));

  return v_id;
end;
$$;

revoke all on function public.teacher_create_class(text, text, integer) from public, anon;
grant execute on function public.teacher_create_class(text, text, integer) to authenticated;

create or replace function public.set_class_code(p_class_id uuid, p_code text)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_code text := btrim(coalesce(p_code, ''));
begin
  if not private.is_teacher_of_class(p_class_id) then
    raise exception 'Бұл сынып сізге тиесілі емес.';
  end if;
  if char_length(v_code) < 4 or char_length(v_code) > 64 then
    raise exception 'Сынып құпиясөзі кемінде 4 таңба болуы керек.';
  end if;
  insert into public.class_secrets (class_id, code_hash, updated_at)
  values (p_class_id, extensions.crypt(v_code, extensions.gen_salt('bf', 10)), now())
  on conflict (class_id)
  do update set code_hash = excluded.code_hash, updated_at = now();
end;
$$;

revoke all on function public.set_class_code(uuid, text) from public, anon;
grant execute on function public.set_class_code(uuid, text) to authenticated;

create or replace function public.set_student_avatar(p_avatar jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_student public.students%rowtype;
  v_clean jsonb;
  v_bad boolean;
begin
  select s.* into v_student
  from public.students s
  where s.id = private.current_student_id();

  if not found then
    raise exception 'Оқушы сессиясы табылмады.';
  end if;
  if coalesce(jsonb_typeof(p_avatar), '') <> 'object' then
    raise exception 'Аватар деректері дұрыс емес.';
  end if;

  v_clean := jsonb_build_object(
    'hair', p_avatar ->> 'hair',
    'eyes', p_avatar ->> 'eyes',
    'clothes', p_avatar ->> 'clothes',
    'hat', p_avatar ->> 'hat',
    'accessory', p_avatar ->> 'accessory'
  );

  with allowed(category, item_id, unlock_xp) as (
    values
      ('hair', 'hair-1', 0), ('hair', 'hair-2', 20), ('hair', 'hair-3', 60), ('hair', 'hair-4', 120),
      ('eyes', 'eyes-1', 0), ('eyes', 'eyes-2', 30), ('eyes', 'eyes-3', 80), ('eyes', 'eyes-4', 150),
      ('clothes', 'clothes-1', 0), ('clothes', 'clothes-2', 25), ('clothes', 'clothes-3', 70), ('clothes', 'clothes-4', 140),
      ('hat', 'none', 0), ('hat', 'hat-1', 40), ('hat', 'hat-2', 90), ('hat', 'hat-3', 180),
      ('accessory', 'none', 0), ('accessory', 'accessory-1', 35), ('accessory', 'accessory-2', 75), ('accessory', 'accessory-3', 160)
  ),
  chosen as (
    select a.category, a.item_id, a.unlock_xp
    from allowed a
    where (a.category = 'hair' and a.item_id = v_clean ->> 'hair')
       or (a.category = 'eyes' and a.item_id = v_clean ->> 'eyes')
       or (a.category = 'clothes' and a.item_id = v_clean ->> 'clothes')
       or (a.category = 'hat' and a.item_id = v_clean ->> 'hat')
       or (a.category = 'accessory' and a.item_id = v_clean ->> 'accessory')
  )
  select
    (select count(*) from chosen) <> 5
      or exists (select 1 from chosen where unlock_xp > v_student.xp)
  into v_bad;

  if v_bad then
    raise exception 'Бұл аватар элементі әлі ашылмаған.';
  end if;

  update public.students
  set avatar = v_clean
  where id = v_student.id;
end;
$$;

revoke all on function public.set_student_avatar(jsonb) from public, anon;
grant execute on function public.set_student_avatar(jsonb) to authenticated;

create or replace function public.submit_article_to_ulan(p_article_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_found boolean;
begin
  update public.ulan_articles
  set submitted_to_ulan_at = now()
  where id = p_article_id
    and student_id = private.current_student_id()
    and status = 'approved'
    and submitted_to_ulan_at is null;
  v_found := found;
  return v_found;
end;
$$;

revoke all on function public.submit_article_to_ulan(uuid) from public, anon;
grant execute on function public.submit_article_to_ulan(uuid) to authenticated;

-- ------------------------------------------------------------
-- Storage path checks
-- ------------------------------------------------------------

create or replace function private.can_read_epub(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.classes c
    where c.id::text = split_part(object_name, '/', 1)
      and (
        c.teacher_id = auth.uid()
        or c.id = private.current_class_id()
      )
  );
$$;

create or replace function private.can_manage_epub(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select private.is_real_user()
     and exists (
       select 1
       from public.classes c
       where c.id::text = split_part(object_name, '/', 1)
         and c.teacher_id = auth.uid()
     );
$$;

create or replace function private.can_read_media(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.media_items m
    where m.storage_path = object_name
      and (
        m.student_id = private.current_student_id()
        or (m.status = 'approved' and m.class_id = private.current_class_id())
        or private.is_teacher_of_class(m.class_id)
      )
  );
$$;

grant execute on function private.can_read_epub(text) to authenticated;
grant execute on function private.can_manage_epub(text) to authenticated;
grant execute on function private.can_read_media(text) to authenticated;

-- ------------------------------------------------------------
-- Table privileges and RLS
-- ------------------------------------------------------------

alter table public.classes enable row level security;
alter table public.class_secrets enable row level security;
alter table public.students enable row level security;
alter table public.student_sessions enable row level security;
alter table public.books enable row level security;
alter table public.reading_entries enable row level security;
alter table public.reviews enable row level security;
alter table public.review_reactions enable row level security;
alter table public.media_items enable row level security;
alter table public.daily_logs enable row level security;
alter table public.habits enable row level security;
alter table public.habit_checks enable row level security;
alter table public.weekly_tasks enable row level security;
alter table public.weekly_responses enable row level security;
alter table public.book_progress enable row level security;
alter table public.ulan_articles enable row level security;

revoke all on table public.classes from anon, authenticated;
revoke all on table public.class_secrets from anon, authenticated;
revoke all on table public.students from anon, authenticated;
revoke all on table public.student_sessions from anon, authenticated;
revoke all on table public.books from anon, authenticated;
revoke all on table public.reading_entries from anon, authenticated;
revoke all on table public.reviews from anon, authenticated;
revoke all on table public.review_reactions from anon, authenticated;
revoke all on table public.media_items from anon, authenticated;
revoke all on table public.daily_logs from anon, authenticated;
revoke all on table public.habits from anon, authenticated;
revoke all on table public.habit_checks from anon, authenticated;
revoke all on table public.weekly_tasks from anon, authenticated;
revoke all on table public.weekly_responses from anon, authenticated;
revoke all on table public.book_progress from anon, authenticated;
revoke all on table public.ulan_articles from anon, authenticated;

grant select, update on public.classes to authenticated;
grant select, insert, update on public.students to authenticated;
grant select, insert, delete on public.books to authenticated;
grant select, insert, update on public.reading_entries to authenticated;
grant select, insert, update on public.reviews to authenticated;
grant select, insert, delete on public.review_reactions to authenticated;
grant select, insert, update on public.media_items to authenticated;
grant select, insert, update on public.daily_logs to authenticated;
grant select, insert, delete on public.habits to authenticated;
grant select, insert, delete on public.habit_checks to authenticated;
grant select, insert, update on public.weekly_tasks to authenticated;
grant select, insert on public.weekly_responses to authenticated;
grant select, insert, update on public.book_progress to authenticated;
grant select, insert, update on public.ulan_articles to authenticated;

-- classes
create policy "classes_select_member_or_teacher"
on public.classes for select to authenticated
using (private.is_teacher_of_class(id) or id = private.current_class_id());

create policy "classes_update_teacher"
on public.classes for update to authenticated
using (private.is_teacher_of_class(id))
with check (private.is_teacher_of_class(id) and teacher_id = auth.uid());

-- students
create policy "students_select_class"
on public.students for select to authenticated
using (class_id = private.current_class_id() or private.is_teacher_of_class(class_id));

create policy "students_insert_teacher"
on public.students for insert to authenticated
with check (private.is_teacher_of_class(class_id));

create policy "students_update_teacher"
on public.students for update to authenticated
using (private.is_teacher_of_class(class_id))
with check (private.is_teacher_of_class(class_id));

-- books
create policy "books_select_class"
on public.books for select to authenticated
using (class_id = private.current_class_id() or private.is_teacher_of_class(class_id));

create policy "books_insert_teacher"
on public.books for insert to authenticated
with check (private.is_teacher_of_class(class_id));

create policy "books_delete_teacher"
on public.books for delete to authenticated
using (private.is_teacher_of_class(class_id));

-- reading entries
create policy "reading_entries_select_own_or_teacher"
on public.reading_entries for select to authenticated
using (student_id = private.current_student_id() or private.is_teacher_of_class(class_id));

create policy "reading_entries_insert_own_pending"
on public.reading_entries for insert to authenticated
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
  and status = 'pending'
  and xp_awarded = 0
);

create policy "reading_entries_update_teacher"
on public.reading_entries for update to authenticated
using (private.is_teacher_of_class(class_id))
with check (private.is_teacher_of_class(class_id));

-- reviews
create policy "reviews_select_visible"
on public.reviews for select to authenticated
using (
  (status = 'approved' and class_id = private.current_class_id())
  or student_id = private.current_student_id()
  or private.is_teacher_of_class(class_id)
);

create policy "reviews_insert_own_pending"
on public.reviews for insert to authenticated
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
  and status = 'pending'
  and xp_awarded = 0
);

create policy "reviews_update_teacher"
on public.reviews for update to authenticated
using (private.is_teacher_of_class(class_id))
with check (private.is_teacher_of_class(class_id));

-- review reactions
create policy "review_reactions_select_visible"
on public.review_reactions for select to authenticated
using (
  student_id = private.current_student_id()
  or exists (
    select 1
    from public.reviews r
    where r.id = review_id
      and (
        (r.status = 'approved' and r.class_id = private.current_class_id())
        or private.is_teacher_of_class(r.class_id)
      )
  )
);

create policy "review_reactions_insert_own_on_classmate"
on public.review_reactions for insert to authenticated
with check (
  student_id = private.current_student_id()
  and exists (
    select 1
    from public.reviews r
    where r.id = review_id
      and r.status = 'approved'
      and r.class_id = private.current_class_id()
      and r.student_id <> private.current_student_id()
  )
);

create policy "review_reactions_delete_own"
on public.review_reactions for delete to authenticated
using (student_id = private.current_student_id());

-- media
create policy "media_items_select_visible"
on public.media_items for select to authenticated
using (
  student_id = private.current_student_id()
  or (status = 'approved' and class_id = private.current_class_id())
  or private.is_teacher_of_class(class_id)
);

create policy "media_items_insert_own_pending"
on public.media_items for insert to authenticated
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
  and status = 'pending'
  and xp_awarded = 0
  and warning_ack = true
);

create policy "media_items_update_teacher"
on public.media_items for update to authenticated
using (private.is_teacher_of_class(class_id))
with check (private.is_teacher_of_class(class_id));

-- daily logs
create policy "daily_logs_select_own_or_teacher"
on public.daily_logs for select to authenticated
using (student_id = private.current_student_id() or private.is_teacher_of_class(class_id));

create policy "daily_logs_insert_own_recent"
on public.daily_logs for insert to authenticated
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
  and date between ((now() at time zone 'Asia/Qyzylorda')::date - 1)
               and (now() at time zone 'Asia/Qyzylorda')::date
);

create policy "daily_logs_update_own_recent"
on public.daily_logs for update to authenticated
using (student_id = private.current_student_id() and class_id = private.current_class_id())
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
  and date between ((now() at time zone 'Asia/Qyzylorda')::date - 1)
               and (now() at time zone 'Asia/Qyzylorda')::date
);

-- habits
create policy "habits_select_own_or_teacher"
on public.habits for select to authenticated
using (student_id = private.current_student_id() or private.is_teacher_of_class(class_id));

create policy "habits_insert_own"
on public.habits for insert to authenticated
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
);

create policy "habits_delete_own"
on public.habits for delete to authenticated
using (student_id = private.current_student_id());

-- habit checks
create policy "habit_checks_select_own_or_teacher"
on public.habit_checks for select to authenticated
using (
  student_id = private.current_student_id()
  or exists (
    select 1
    from public.habits h
    where h.id = habit_id
      and private.is_teacher_of_class(h.class_id)
  )
);

create policy "habit_checks_insert_own_recent"
on public.habit_checks for insert to authenticated
with check (
  student_id = private.current_student_id()
  and exists (
    select 1
    from public.habits h
    where h.id = habit_id
      and h.student_id = private.current_student_id()
  )
  and date between ((now() at time zone 'Asia/Qyzylorda')::date - 6)
               and (now() at time zone 'Asia/Qyzylorda')::date
);

create policy "habit_checks_delete_own"
on public.habit_checks for delete to authenticated
using (student_id = private.current_student_id());

-- weekly tasks
create policy "weekly_tasks_select_class"
on public.weekly_tasks for select to authenticated
using (class_id = private.current_class_id() or private.is_teacher_of_class(class_id));

create policy "weekly_tasks_insert_teacher"
on public.weekly_tasks for insert to authenticated
with check (private.is_teacher_of_class(class_id));

create policy "weekly_tasks_update_teacher"
on public.weekly_tasks for update to authenticated
using (private.is_teacher_of_class(class_id))
with check (private.is_teacher_of_class(class_id));

-- weekly responses
create policy "weekly_responses_select_own_or_teacher"
on public.weekly_responses for select to authenticated
using (student_id = private.current_student_id() or private.is_teacher_of_class(class_id));

create policy "weekly_responses_insert_own_current_week"
on public.weekly_responses for insert to authenticated
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
  and week_start = date_trunc(
    'week',
    (now() at time zone 'Asia/Qyzylorda')::date
  )::date
);

-- EPUB progress
create policy "book_progress_select_own_or_teacher"
on public.book_progress for select to authenticated
using (
  student_id = private.current_student_id()
  or exists (
    select 1
    from public.books b
    where b.id = book_id
      and private.is_teacher_of_class(b.class_id)
  )
);

create policy "book_progress_insert_own_class_book"
on public.book_progress for insert to authenticated
with check (
  student_id = private.current_student_id()
  and exists (
    select 1
    from public.books b
    where b.id = book_id
      and b.class_id = private.current_class_id()
  )
);

create policy "book_progress_update_own_class_book"
on public.book_progress for update to authenticated
using (
  student_id = private.current_student_id()
  and exists (
    select 1
    from public.books b
    where b.id = book_id
      and b.class_id = private.current_class_id()
  )
)
with check (
  student_id = private.current_student_id()
  and exists (
    select 1
    from public.books b
    where b.id = book_id
      and b.class_id = private.current_class_id()
  )
);

-- «Ұлан» articles
create policy "ulan_articles_select_own_or_teacher"
on public.ulan_articles for select to authenticated
using (student_id = private.current_student_id() or private.is_teacher_of_class(class_id));

create policy "ulan_articles_insert_own_pending"
on public.ulan_articles for insert to authenticated
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
  and status = 'pending'
  and submitted_to_ulan_at is null
);

create policy "ulan_articles_update_teacher"
on public.ulan_articles for update to authenticated
using (private.is_teacher_of_class(class_id))
with check (private.is_teacher_of_class(class_id));

-- ------------------------------------------------------------
-- Storage buckets and policies
-- ------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('epubs', 'epubs', false, 62914560, array['application/epub+zip']),
  ('media', 'media', false, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "rtc_epubs_read"
on storage.objects for select to authenticated
using (bucket_id = 'epubs' and private.can_read_epub(name));

create policy "rtc_epubs_insert"
on storage.objects for insert to authenticated
with check (bucket_id = 'epubs' and private.can_manage_epub(name));

create policy "rtc_epubs_delete"
on storage.objects for delete to authenticated
using (bucket_id = 'epubs' and private.can_manage_epub(name));

create policy "rtc_media_read"
on storage.objects for select to authenticated
using (bucket_id = 'media' and private.can_read_media(name));

create policy "rtc_media_insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'media'
  and split_part(name, '/', 1) = private.current_student_id()::text
);
