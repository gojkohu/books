-- 5. migráció: olvasási haladás és statisztikák
-- page_count:   a könyv oldalszáma (felhasználónként, mert a kiadások eltérnek)
-- current_page: hol tartok most
-- reading_log:  minden haladás-mentés egy sor → napi/havi olvasott oldalak, sorozat (streak)

alter table public.user_books add column if not exists page_count int;
alter table public.user_books add column if not exists current_page int;
alter table public.user_books drop constraint if exists user_books_pages_valid;
alter table public.user_books add constraint user_books_pages_valid check (
  (page_count is null or page_count between 1 and 20000)
  and (current_page is null or current_page between 0 and 20000)
);

-- a naplóban eddig megadott oldalszám átköltöztetése
update public.user_books
   set page_count = (review->>'pages')::int
 where page_count is null
   and jsonb_typeof(review->'pages') = 'number'
   and (review->>'pages')::numeric between 1 and 20000;

create table if not exists public.reading_log (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  user_book_id uuid not null references public.user_books(id) on delete cascade,
  page int not null check (page between 0 and 20000),
  pages_read int not null default 0 check (pages_read between -20000 and 20000),
  logged_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists reading_log_user_day on public.reading_log (user_id, logged_on);

alter table public.reading_log enable row level security;
drop policy if exists "napló: saját" on public.reading_log;
create policy "napló: saját" on public.reading_log
  for all using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.user_books ub where ub.id = user_book_id and ub.user_id = auth.uid())
  );

grant select, insert, delete on public.reading_log to authenticated;
