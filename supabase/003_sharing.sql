-- 3. migráció: felhasználónév, nyilvános polc (jóváhagyott tagoknak), ajánlások
-- (2026-11-29-én pótólag lefuttatva; a recommend_book újabb változata a 009_find_by_email.sql-ben)

alter table public.profiles
  add constraint username_format check (username is null or username ~ '^[a-z0-9_]{3,24}$');

create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  message text check (char_length(message) <= 500),
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create index on public.recommendations (to_user, created_at desc);
alter table public.recommendations enable row level security;

create policy "ajánlás: küldő vagy címzett olvashatja" on public.recommendations
  for select using (public.is_active() and (to_user = auth.uid() or from_user = auth.uid()));
create policy "ajánlás: címzett törölhet" on public.recommendations
  for delete using (public.is_active() and to_user = auth.uid());
create policy "ajánlás: címzett olvasottnak jelölhet" on public.recommendations
  for update using (public.is_active() and to_user = auth.uid());
-- beszúrás csak az RPC-n át (nincs insert policy); frissíteni csak a 'seen' mezőt lehet
revoke update on public.recommendations from authenticated, anon;
grant select, delete on public.recommendations to authenticated;
grant update (seen) on public.recommendations to authenticated;

create function public.recommend_book(p_username text, p_book_id uuid, p_message text)
returns void language plpgsql security definer set search_path = public as $$
declare v_to uuid;
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  select id into v_to from public.profiles
    where username = lower(trim(p_username)) and approved;
  if v_to is null then raise exception 'Nincs ilyen felhasználó'; end if;
  if v_to = auth.uid() then raise exception 'Magadnak nem ajánlhatsz könyvet'; end if;
  insert into public.recommendations (from_user, to_user, book_id, message)
  values (auth.uid(), v_to, p_book_id, nullif(trim(p_message), ''));
end $$;

create function public.my_recommendations()
returns table (id uuid, seen boolean, message text, created_at timestamptz,
               from_name text, from_username text,
               book_id uuid, title text, authors text[], cover_url text)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  return query
    select r.id, r.seen, r.message, r.created_at, p.display_name, p.username,
           b.id, b.title, b.authors, b.cover_url
    from public.recommendations r
    join public.profiles p on p.id = r.from_user
    join public.books b on b.id = r.book_id
    where r.to_user = auth.uid()
    order by r.created_at desc;
end $$;

revoke all on function public.recommend_book(text, uuid, text) from public, anon;
revoke all on function public.my_recommendations() from public, anon;
grant execute on function public.recommend_book(text, uuid, text) to authenticated;
grant execute on function public.my_recommendations() to authenticated;
