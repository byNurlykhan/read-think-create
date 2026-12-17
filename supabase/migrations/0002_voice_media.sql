-- «Кітап дауысы»: оқушы кітаптан үзінді оқып, дауысын жазады.
-- Дыбыс жазбасы суретпен бір кестеде сақталады, айырмасы kind бағанында.

alter table public.media_items
  add column if not exists kind text not null default 'image';

alter table public.media_items
  drop constraint if exists media_items_kind_check;

alter table public.media_items
  add constraint media_items_kind_check check (kind in ('image', 'audio'));

-- Оқушы өз жазбасын жүктегенде kind мәнін өзі таңдайды, бірақ тек осы екеуінің бірін.
drop policy if exists "media_items_insert_own_pending" on public.media_items;

create policy "media_items_insert_own_pending"
on public.media_items for insert to authenticated
with check (
  student_id = private.current_student_id()
  and class_id = private.current_class_id()
  and status = 'pending'
  and xp_awarded = 0
  and warning_ack = true
  and kind in ('image', 'audio')
);

-- media бакеті енді дыбыс файлдарын да қабылдайды.
update storage.buckets
set allowed_mime_types = array[
  'image/jpeg',
  'image/png',
  'image/webp',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/mpeg'
]
where id = 'media';
