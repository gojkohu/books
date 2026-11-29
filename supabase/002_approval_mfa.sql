-- 2. migráció: admin jóváhagyás (e-mail alapján) + kötelező kétlépcsős azonosítás (aal2)

alter table public.profiles add column approved boolean not null default false;
alter table public.profiles add column is_admin boolean not null default false;

-- Az e-mail címek külön táblában, amelyet kliens soha nem olvashat közvetlenül (nincs policy).
create table public.account_emails (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null
);
create table public.allowed_emails (
  email text primary key,
  approved_at timestamptz not null default now()
);
alter table public.account_emails enable row level security;
alter table public.allowed_emails enable row level security;

insert into public.account_emails (id, email)
  select id, lower(email) from auth.users on conflict do nothing;

-- Regisztráció: e-mail eltárolása; előre jóváhagyott e-mail automatikusan aktív lesz
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, approved)
  values (new.id, split_part(new.email, '@', 1),
          exists (select 1 from public.allowed_emails where email = lower(new.email)));
  insert into public.account_emails (id, email) values (new.id, lower(new.email));
  return new;
end $$;

-- Aktív = jóváhagyott ÉS kétlépcsős azonosítással belépett (aal2)
create function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
     and exists (select 1 from public.profiles where id = auth.uid() and approved)
$$;
create function public.is_admin_active() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
     and exists (select 1 from public.profiles where id = auth.uid() and approved and is_admin)
$$;

-- Jogosultságok újra: minden adathoz is_active() kell
drop policy "profil: saját vagy nyilvános polc" on public.profiles;
create policy "profil: saját vagy nyilvános polc" on public.profiles
  for select using (id = auth.uid() or (shelf_public and public.is_active()));

drop policy "könyv: bejelentkezve olvasható" on public.books;
drop policy "könyv: bejelentkezve felvehető" on public.books;
create policy "könyv: aktív olvashatja" on public.books
  for select to authenticated using (public.is_active());
create policy "könyv: aktív felveheti" on public.books
  for insert to authenticated with check (public.is_active());

drop policy "polc: saját vagy nyilvános" on public.user_books;
drop policy "polc: saját írás" on public.user_books;
create policy "polc: saját vagy nyilvános" on public.user_books
  for select using (
    public.is_active() and (
      user_id = auth.uid()
      or exists (select 1 from public.profiles p where p.id = user_id and p.shelf_public)
    )
  );
create policy "polc: saját írás" on public.user_books
  for all using (public.is_active() and user_id = auth.uid())
  with check (public.is_active() and user_id = auth.uid());

-- Saját profilon csak ezek a mezők módosíthatók (approved / is_admin NEM)
revoke update on public.profiles from authenticated, anon;
grant update (username, display_name, languages, shelf_public) on public.profiles to authenticated;

-- Admin függvények
create function public.admin_list_users()
returns table (id uuid, email text, display_name text, approved boolean, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin_active() then raise exception 'forbidden'; end if;
  return query
    select p.id, a.email, p.display_name, p.approved, p.created_at
    from public.profiles p join public.account_emails a on a.id = p.id
    order by p.approved, p.created_at desc;
end $$;

create function public.admin_set_approval(p_email text, p_approved boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v text := lower(trim(p_email));
begin
  if not public.is_admin_active() then raise exception 'forbidden'; end if;
  if p_approved then
    insert into public.allowed_emails (email) values (v) on conflict do nothing;
  else
    delete from public.allowed_emails where email = v;
  end if;
  update public.profiles set approved = p_approved
  where id in (select id from public.account_emails where email = v)
    and (p_approved or id <> auth.uid());
end $$;

revoke all on function public.admin_list_users() from public, anon;
revoke all on function public.admin_set_approval(text, boolean) from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_set_approval(text, boolean) to authenticated;

-- ===== EGYSZERI LÉPÉS: tedd magadat adminná (írd be a SAJÁT e-mail címedet!) =====
-- update public.profiles set approved = true, is_admin = true
-- where id = (select id from auth.users where email = 'IDE_AZ_EMAIL_CIMED');
