-- 6. migráció: fél csillagos értékelés (0,5 – 5, fél lépésekben)
-- rating: smallint → numeric(2,1); a szempontonkénti ratings jsonb is engedi a fél értékeket.

alter table public.user_books drop constraint if exists user_books_rating_check;
alter table public.user_books alter column rating type numeric(2,1) using rating::numeric;
alter table public.user_books drop constraint if exists user_books_rating_half;
alter table public.user_books add constraint user_books_rating_half check (
  rating is null or (rating between 0.5 and 5 and rating * 2 = round(rating * 2))
);

alter table public.user_books drop constraint if exists user_books_ratings_valid;
alter table public.user_books add constraint user_books_ratings_valid check (
  jsonb_typeof(ratings) = 'object'
  and not jsonb_path_exists(ratings, '$.* ? (@.type() != "number" || @ < 0.5 || @ > 5 || (@ * 2).floor() != @ * 2)')
);
