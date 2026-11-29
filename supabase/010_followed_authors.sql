-- 10. migráció: kedvenc (követett) szerzők és az új könyveikről szóló értesítés.
-- followed_authors: akiknek az új könyveiről értesítést kérsz.
-- seen_new_books: a már látott „új könyv” értesítések (így a jelvény csak az újakat számolja).

create table if not exists public.followed_authors (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  created_at timestamptz not null default now(),
  primary key (user_id, name)
);
alter table public.followed_authors enable row level security;
drop policy if exists "követés: saját" on public.followed_authors;
create policy "követés: saját" on public.followed_authors
  for all using (public.is_active() and user_id = auth.uid()) with check (public.is_active() and user_id = auth.uid());
grant select, insert, delete on public.followed_authors to authenticated;

create table if not exists public.seen_new_books (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  key text not null check (char_length(key) <= 200),
  seen_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.seen_new_books enable row level security;
drop policy if exists "látott: saját" on public.seen_new_books;
create policy "látott: saját" on public.seen_new_books
  for all using (public.is_active() and user_id = auth.uid()) with check (public.is_active() and user_id = auth.uid());
grant select, insert, delete on public.seen_new_books to authenticated;
