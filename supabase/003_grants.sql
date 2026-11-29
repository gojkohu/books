-- 3. migráció: táblaszintű jogosultságok
-- Az újabb Supabase projektekben az új public táblák NEM kapnak automatikusan
-- jogot az anon/authenticated szerepkörre, ezért a kliens "permission denied for table"
-- hibát kapott az RLS kiértékelése előtt. A sorszintű szűrést továbbra is az RLS végzi.

grant usage on schema public to authenticated;

-- profiles: olvasás; módosítás csak a 002-ben megadott oszlopokra (approved/is_admin nem)
grant select on public.profiles to authenticated;

-- books: aktív felhasználó olvashatja és felveheti
grant select, insert on public.books to authenticated;

-- user_books: saját polc teljes kezelése (RLS korlátozza a saját sorokra)
grant select, insert, update, delete on public.user_books to authenticated;

-- account_emails / allowed_emails: szándékosan NINCS grant – csak security definer
-- függvények (admin_list_users, admin_set_approval, handle_new_user) érik el.
