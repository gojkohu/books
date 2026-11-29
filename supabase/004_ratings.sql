-- 4. migráció: többszempontú értékelés és olvasónapló (LEFUTTATVA a Supabase-ben)
-- ratings: szempontonként 1–5 csillag, pl. {"story": 5, "characters": 4}; az összbenyomás marad a rating oszlopban.
-- review: az olvasónapló többi része (érzések, idézet, történetív, szereplők, ajánlás, tanulságok…),
--         a szerkezetet lásd src/lib/review.ts.
-- started_at: olvasás kezdete (a befejezés a meglévő finished_at oszlop).
-- Jogosultság: a user_books táblára már van select/insert/update grant (003_grants.sql), az RLS
-- („polc: saját írás”) csak a saját sorok írását engedi, így új jogosultság nem kell.

alter table public.user_books add column if not exists ratings jsonb not null default '{}'::jsonb;
alter table public.user_books add column if not exists review jsonb not null default '{}'::jsonb;
alter table public.user_books add column if not exists started_at date;

alter table public.user_books drop constraint if exists user_books_ratings_valid;
alter table public.user_books add constraint user_books_ratings_valid check (
  jsonb_typeof(ratings) = 'object'
  and not jsonb_path_exists(ratings, '$.* ? (@.type() != "number" || @ < 1 || @ > 5)')
);

alter table public.user_books drop constraint if exists user_books_review_valid;
alter table public.user_books add constraint user_books_review_valid check (
  jsonb_typeof(review) = 'object' and pg_column_size(review) < 32000
);
