-- 9. migráció: barátjelölés, közös olvasás és könyvajánlás felhasználónévvel VAGY e-mail-címmel.
-- Az e-mail-cím csak pontos egyezéssel keres, és sosem kerül vissza a hívóhoz.

create or replace function public.resolve_member(p text) returns uuid
language plpgsql security definer stable set search_path = public as $$
declare v text := lower(trim(p)); v_id uuid;
begin
  if v like '%@%' then
    select pr.id into v_id from account_emails a join profiles pr on pr.id = a.id
      where a.email = v and pr.approved;
  else
    select id into v_id from profiles where username = v and approved;
  end if;
  if v_id is null then raise exception 'Nincs ilyen jóváhagyott tag (felhasználónév vagy e-mail-cím)'; end if;
  return v_id;
end $$;
revoke all on function public.resolve_member(text) from public, anon, authenticated;

create or replace function public.recommend_book(p_username text, p_book_id uuid, p_message text)
returns void language plpgsql security definer set search_path = public as $$
declare v_to uuid;
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  v_to := public.resolve_member(p_username);
  if v_to = auth.uid() then raise exception 'Magadnak nem ajánlhatsz könyvet'; end if;
  insert into public.recommendations (from_user, to_user, book_id, message)
  values (auth.uid(), v_to, p_book_id, nullif(trim(p_message), ''));
end $$;

create or replace function public.buddy_invite(p_username text, p_book_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_to uuid;
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  v_to := public.resolve_member(p_username);
  if v_to = auth.uid() then raise exception 'Magaddal nem olvashatsz közösen 🙂'; end if;
  if exists (select 1 from buddy_reads where book_id = p_book_id
             and ((inviter = auth.uid() and invitee = v_to) or (inviter = v_to and invitee = auth.uid()))) then
    raise exception 'Ezt a könyvet már közösen olvassátok (vagy van függő meghívás)';
  end if;
  insert into buddy_reads (book_id, inviter, invitee) values (p_book_id, auth.uid(), v_to);
end $$;

create or replace function public.friend_request(p_username text)
returns text language plpgsql security definer set search_path = public as $$
declare v_to uuid; v_row friendships;
begin
  if not public.is_active() then raise exception 'forbidden'; end if;
  v_to := public.resolve_member(p_username);
  if v_to = auth.uid() then raise exception 'Magadat nem jelölheted 🙂'; end if;
  select * into v_row from friendships
    where least(requester, addressee) = least(auth.uid(), v_to) and greatest(requester, addressee) = greatest(auth.uid(), v_to);
  if v_row.id is not null then
    if v_row.status = 'accepted' then return 'Már barátok vagytok'; end if;
    if v_row.addressee = auth.uid() then
      update friendships set status = 'accepted' where id = v_row.id;
      return 'Barátok lettetek 💗';
    end if;
    return 'A jelölés már elküldve';
  end if;
  insert into friendships (requester, addressee) values (auth.uid(), v_to);
  return 'Jelölés elküldve';
end $$;
