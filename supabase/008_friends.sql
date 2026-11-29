-- 8. migráció: barátok és választható megosztás
-- friendships: kölcsönös barátság (jelölés → elfogadás).
-- profiles.share_settings: mit láthatnak a barátok (polc, értékelés, jegyzet, napló, haladás, statisztika).
-- user_books.hidden: az adott könyv a barátok elől is rejtett.
-- A barátok adatai csak security definer függvényeken át, a beállítások szerint szűrve érhetők el.

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
alter table public.friendships enable row level security;

alter table public.profiles add column if not exists share_settings jsonb not null
  default '{"shelf": true, "ratings": true, "notes": false, "journal": false, "progress": true, "stats": false}'::jsonb;
alter table public.profiles drop constraint if exists profiles_share_settings_obj;
alter table public.profiles add constraint profiles_share_settings_obj check (jsonb_typeof(share_settings) = 'object');
grant update (share_settings) on public.profiles to authenticated;

alter table public.user_books add column if not exists hidden boolean not null default false;

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from friendships where status = 'accepted'
    and ((requester = a and addressee = b) or (requester = b and addressee = a)))
$$;

create or replace function public.friend_request(p_username text)
returns text language plpgsql security definer set search_path = public as $$
declare v_to uuid; v_row friendships;
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  select id into v_to from profiles where username = lower(trim(p_username)) and approved;
  if v_to is null then raise exception 'Nincs ilyen felhasználó'; end if;
  if v_to = auth.uid() then raise exception 'Magadat nem jelölheted 🙂'; end if;
  select * into v_row from friendships
    where least(requester, addressee) = least(auth.uid(), v_to) and greatest(requester, addressee) = greatest(auth.uid(), v_to);
  if v_row.id is not null then
    if v_row.status = 'accepted' then return 'Már barátok vagytok'; end if;
    if v_row.addressee = auth.uid() then -- ő már jelölt téged: elfogadás
      update friendships set status = 'accepted' where id = v_row.id;
      return 'Barátok lettetek 💗';
    end if;
    return 'A jelölés már elküldve';
  end if;
  insert into friendships (requester, addressee) values (auth.uid(), v_to);
  return 'Jelölés elküldve';
end $$;

create or replace function public.friend_respond(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  if p_accept then
    update friendships set status = 'accepted' where id = p_id and addressee = auth.uid() and status = 'pending';
  else
    delete from friendships where id = p_id and addressee = auth.uid() and status = 'pending';
  end if;
end $$;

create or replace function public.friend_remove(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  delete from friendships where id = p_id and auth.uid() in (requester, addressee);
end $$;

-- barátlista, a barát éppen olvasott könyveivel (ha a haladását megosztja)
create or replace function public.my_friends()
returns table (id uuid, status text, incoming boolean, name text, username text, reading jsonb, shares jsonb)
language plpgsql security definer stable set search_path = public as $$
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  return query
    select f.id, f.status, f.addressee = auth.uid(), p.display_name, p.username,
      case when f.status = 'accepted' and coalesce((p.share_settings->>'shelf')::boolean, true)
                and coalesce((p.share_settings->>'progress')::boolean, true) then
        (select coalesce(jsonb_agg(jsonb_build_object('title', b.title, 'cover_url', b.cover_url,
                  'current_page', ub.current_page, 'page_count', ub.page_count) order by ub.updated_at desc), '[]'::jsonb)
           from user_books ub join books b on b.id = ub.book_id
           where ub.user_id = p.id and ub.status = 'reading' and not ub.hidden)
      else '[]'::jsonb end,
      case when f.status = 'accepted' then p.share_settings else '{}'::jsonb end
    from friendships f
    join profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
    where auth.uid() in (f.requester, f.addressee)
    order by f.status desc, p.display_name;
end $$;

-- egy barát polca a megosztási beállításai szerint (amit nem oszt meg, az null)
create or replace function public.friend_shelf(p_username text)
returns table (id uuid, status text, rating numeric, ratings jsonb, note text, review jsonb,
               current_page int, page_count int, started_at date, finished_at date, book jsonb, owner_name text)
language plpgsql security definer stable set search_path = public as $$
declare v_id uuid; v_name text; s jsonb;
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  select pr.id, coalesce(pr.display_name, pr.username), pr.share_settings into v_id, v_name, s
    from profiles pr where pr.username = lower(trim(p_username));
  if v_id is null or not public.are_friends(auth.uid(), v_id) then raise exception 'Csak a barátaid polcát nézheted meg'; end if;
  if not coalesce((s->>'shelf')::boolean, true) then raise exception 'A barátod nem osztja meg a polcát'; end if;
  return query
    select ub.id, ub.status,
      case when (s->>'ratings')::boolean then ub.rating end,
      case when (s->>'ratings')::boolean then ub.ratings else '{}'::jsonb end,
      case when (s->>'notes')::boolean then ub.note end,
      case when (s->>'journal')::boolean then ub.review else '{}'::jsonb end,
      case when (s->>'progress')::boolean then ub.current_page end,
      ub.page_count,
      case when (s->>'progress')::boolean then ub.started_at end,
      case when (s->>'progress')::boolean or (s->>'stats')::boolean then ub.finished_at end,
      to_jsonb(b), v_name
    from user_books ub join books b on b.id = ub.book_id
    where ub.user_id = v_id and not ub.hidden
    order by ub.updated_at desc;
end $$;

revoke all on function public.are_friends(uuid, uuid) from public, anon;
revoke all on function public.friend_request(text) from public, anon;
revoke all on function public.friend_respond(uuid, boolean) from public, anon;
revoke all on function public.friend_remove(uuid) from public, anon;
revoke all on function public.my_friends() from public, anon;
revoke all on function public.friend_shelf(text) from public, anon;
grant execute on function public.friend_request(text) to authenticated;
grant execute on function public.friend_respond(uuid, boolean) to authenticated;
grant execute on function public.friend_remove(uuid) to authenticated;
grant execute on function public.my_friends() to authenticated;
grant execute on function public.friend_shelf(text) to authenticated;

-- a rejtett könyvek a nyilvános polcon se látszódjanak
drop policy if exists "polc: saját vagy nyilvános" on public.user_books;
create policy "polc: saját vagy nyilvános" on public.user_books
  for select using (
    public.is_active() and (
      user_id = auth.uid()
      or (not hidden and exists (select 1 from public.profiles p where p.id = user_id and p.shelf_public))
    )
  );
