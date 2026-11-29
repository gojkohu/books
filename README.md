# books.tginfo.hu – Könyvespolc

Vite + React + TypeScript + Supabase. Telepítés: Cloudflare (Workers Builds).

## Fejlesztés
1. `cp .env.example .env`, majd töltsd ki a Supabase URL-t és a publishable kulcsot.
2. `npm install && npm run dev`

## Adatbázis
A `supabase/schema.sql` tartalmát futtasd le a Supabase SQL Editorban.

## Éles
Build command: `npm run build`, deploy: `npx wrangler deploy` (lásd `wrangler.jsonc`).
Build változók: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
