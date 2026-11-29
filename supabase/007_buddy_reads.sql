-- 7. migráció: közös olvasás (buddy read) spoilermentes jegyzetekkel
-- Két jóváhagyott tag ugyanazt a könyvet olvassa: látják egymás haladását (csak oldalszám/százalék),
-- és az oldalhoz kötött jegyzetek csak akkor jelennek meg, ha az olvasó már elérte azt az oldalt.
-- Minden olvasás/írás security definer függvényeken át megy, közvetlen táblajog nincs.

create table if not exists public.buddy_reads (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  inviter uuid not null references public.profiles(id) on delete cascade,
  invitee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active')),
  created_at timestamptz not null default now(),
  check (inviter <> invitee),
  unique (book_id, inviter, invitee)
);
create index if not exists buddy_reads_invitee on public.buddy_reads (invitee);
create index if not exists buddy_reads_inviter on public.buddy_reads (inviter);
alter table public.buddy_reads enable row level security;

create table if not exists public.buddy_notes (
  id uuid primary key default gen_random_uuid(),
  buddy_id uuid not null references public.buddy_reads(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  page int not null check (page between 0 and 20000),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists buddy_notes_buddy on public.buddy_notes (buddy_id, page);
alter table public.buddy_notes enable row level security;
-- nincs policy és nincs grant: csak a lenti függvényeken át érhetők el

-- résztvevő-e a hívó
create or replace function public.buddy_member(p_id uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from buddy_reads where id = p_id and auth.uid() in (inviter, invitee))
$$;

create or replace function public.buddy_invite(p_username text, p_book_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_to uuid;
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  select id into v_to from profiles where username = lower(trim(p_username)) and approved;
  if v_to is null then raise exception 'Nincs ilyen felhasználó'; end if;
  if v_to = auth.uid() then raise exception 'Magaddal nem olvashatsz közösen 🙂'; end if;
  if exists (select 1 from buddy_reads where book_id = p_book_id
             and ((inviter = auth.uid() and invitee = v_to) or (inviter = v_to and invitee = auth.uid()))) then
    raise exception 'Ezt a könyvet már közösen olvassátok (vagy van függő meghívás)';
  end if;
  insert into buddy_reads (book_id, inviter, invitee) values (p_book_id, auth.uid(), v_to);
end $$;

-- elfogadás: a meghívott polcára is felkerül a könyv „olvasom” állapotban
create or replace function public.buddy_respond(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_book uuid;
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  select book_id into v_book from buddy_reads where id = p_id and invitee = auth.uid() and status = 'pending';
  if v_book is null then raise exception 'Nincs ilyen meghívás'; end if;
  if p_accept then
    update buddy_reads set status = 'active' where id = p_id;
    insert into user_books (user_id, book_id, status, started_at)
      values (auth.uid(), v_book, 'reading', current_date)
      on conflict (user_id, book_id) do update
        set status = 'reading', started_at = coalesce(user_books.started_at, current_date)
        where user_books.status = 'want';
  else
    delete from buddy_reads where id = p_id;
  end if;
end $$;

create or replace function public.buddy_leave(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active() or not public.buddy_member(p_id) then raise exception 'forbidden'; end if;
  delete from buddy_reads where id = p_id;
end $$;

-- a hívó közös olvasásai mindkét fél haladásával
create or replace function public.my_buddy_reads()
returns table (id uuid, status text, i_invited boolean, partner_name text, partner_username text,
               book_id uuid, title text, authors text[], cover_url text,
               my_page int, my_count int, my_status text,
               partner_page int, partner_count int, partner_status text,
               notes int, created_at timestamptz)
language plpgsql security definer stable set search_path = public as $$
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  return query
    select br.id, br.status, br.inviter = auth.uid(), p.display_name, p.username,
           b.id, b.title, b.authors, b.cover_url,
           me.current_page, me.page_count, me.status,
           pa.current_page, pa.page_count, pa.status,
           (select count(*)::int from buddy_notes n where n.buddy_id = br.id),
           br.created_at
    from buddy_reads br
    join profiles p on p.id = case when br.inviter = auth.uid() then br.invitee else br.inviter end
    join books b on b.id = br.book_id
    left join user_books me on me.user_id = auth.uid() and me.book_id = br.book_id
    left join user_books pa on pa.user_id = p.id and pa.book_id = br.book_id
    where auth.uid() in (br.inviter, br.invitee)
    order by br.created_at desc;
end $$;

-- jegyzetek: a társ jegyzete csak akkor olvasható, ha már elérted az oldalát (különben csak jelzés)
create or replace function public.buddy_notes_for(p_id uuid)
returns table (id uuid, mine boolean, author text, page int, body text, hidden boolean, created_at timestamptz)
language plpgsql security definer stable set search_path = public as $$
declare v_page int; v_done boolean;
begin
  if not public.is_active() or not public.buddy_member(p_id) then raise exception 'forbidden'; end if;
  select coalesce(ub.current_page, 0), ub.status = 'read' into v_page, v_done
    from buddy_reads br left join user_books ub on ub.user_id = auth.uid() and ub.book_id = br.book_id
    where br.id = p_id;
  return query
    select n.id, n.user_id = auth.uid(), p.display_name, n.page,
           case when n.user_id = auth.uid() or coalesce(v_done, false) or n.page <= coalesce(v_page, 0) then n.body end,
           not (n.user_id = auth.uid() or coalesce(v_done, false) or n.page <= coalesce(v_page, 0)),
           n.created_at
    from buddy_notes n join profiles p on p.id = n.user_id
    where n.buddy_id = p_id
    order by n.page, n.created_at;
end $$;

create or replace function public.buddy_add_note(p_id uuid, p_page int, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active() or not public.buddy_member(p_id) then raise exception 'forbidden'; end if;
  if not exists (select 1 from buddy_reads where id = p_id and status = 'active') then
    raise exception 'A közös olvasás még nincs elfogadva';
  end if;
  insert into buddy_notes (buddy_id, user_id, page, body) values (p_id, auth.uid(), greatest(0, p_page), trim(p_body));
end $$;

revoke all on function public.buddy_member(uuid) from public, anon;
revoke all on function public.buddy_invite(text, uuid) from public, anon;
revoke all on function public.buddy_respond(uuid, boolean) from public, anon;
revoke all on function public.buddy_leave(uuid) from public, anon;
revoke all on function public.my_buddy_reads() from public, anon;
revoke all on function public.buddy_notes_for(uuid) from public, anon;
revoke all on function public.buddy_add_note(uuid, int, text) from public, anon;
grant execute on function public.buddy_invite(text, uuid) to authenticated;
grant execute on function public.buddy_respond(uuid, boolean) to authenticated;
grant execute on function public.buddy_leave(uuid) to authenticated;
grant execute on function public.my_buddy_reads() to authenticated;
grant execute on function public.buddy_notes_for(uuid) to authenticated;
grant execute on function public.buddy_add_note(uuid, int, text) to authenticated;
