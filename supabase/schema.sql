-- books.tginfo.hu – 1. verzió sémája. Supabase SQL Editorban futtasd le egyben.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  languages text[] not null default '{hun}',   -- ISO 639-2 kódok (hun, eng, ger, fre...)
  shelf_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'openlibrary',
  source_id text not null,
  title text not null,
  authors text[] not null default '{}',
  cover_url text,
  languages text[] not null default '{}',
  subjects text[] not null default '{}',
  first_publish_year int,
  created_at timestamptz not null default now(),
  unique (source, source_id)
);

create table public.user_books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  status text not null check (status in ('read','reading','want')),
  rating smallint check (rating between 1 and 5),
  note text,
  finished_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, book_id)
);
create index on public.user_books (user_id, status);

-- profil automatikus létrehozása regisztrációkor
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Jogosultságok (Row Level Security)
alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.user_books enable row level security;

create policy "profil: saját vagy nyilvános polc" on public.profiles
  for select using (id = auth.uid() or shelf_public);
create policy "profil: saját módosítás" on public.profiles
  for update using (id = auth.uid());

create policy "könyv: bejelentkezve olvasható" on public.books
  for select to authenticated using (true);
create policy "könyv: bejelentkezve felvehető" on public.books
  for insert to authenticated with check (true);

create policy "polc: saját vagy nyilvános" on public.user_books
  for select using (
    user_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = user_id and p.shelf_public)
  );
create policy "polc: saját írás" on public.user_books
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
