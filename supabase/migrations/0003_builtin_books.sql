-- Әр жаңа сыныпқа kazneb.kz-тен алынған екі кітап өздігінен қосылады.
-- Файлдары сайттың public/books қалтасында тұр, epub_path «builtin:» деп басталады.

create or replace function private.add_builtin_books(p_class_id uuid)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into public.books (class_id, title, author, pages, genre, description, cover_color, epub_path)
  select p_class_id, b.title, b.author, b.pages, b.genre, b.description, b.cover_color, b.epub_path
  from (values
    ('Таза бұлақ', 'Ыбырай Алтынсарин', 10, 'story',
     'Алтынсариннің балаларға арнап жазған бес қысқа әңгімесі. Ақсақ құмырсқа, ескі таға, қисық өскен ағаш. Кішкентай нәрседен үлкен сабақ шығады. Мәтін kazneb.kz кітапханасындағы басылымнан алынды.',
     '#0F766E', 'builtin:taza-bulak.epub'),
    ('Аттың сыны', 'Абай Құнанбайұлы', 8, 'poem',
     'Абайдың екі өлеңі. Бірінде жүйрік аттың келбеті, екіншісінде қансонарда аңға шыққан бүркітші. Мәтін kazneb.kz кітапханасындағы 1974 жылғы басылымнан алынды.',
     '#C2410C', 'builtin:attyn-syny.epub')
  ) as b(title, author, pages, genre, description, cover_color, epub_path)
  where not exists (
    select 1 from public.books x where x.class_id = p_class_id and x.epub_path = b.epub_path
  );
$$;

create or replace function private.trg_class_builtin_books()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform private.add_builtin_books(new.id);
  return new;
end;
$$;

drop trigger if exists classes_builtin_books on public.classes;
create trigger classes_builtin_books
after insert on public.classes
for each row execute function private.trg_class_builtin_books();

-- Бұрын құрылған сыныптарға да қосып қояйық.
select private.add_builtin_books(id) from public.classes;
