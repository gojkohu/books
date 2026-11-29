import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)

export type Book = {
  id: string
  source: string // 'openlibrary' | 'wikidata' | 'google'
  source_id: string
  title: string
  authors: string[]
  cover_url: string | null
  languages: string[]
  first_publish_year: number | null
}
export type Status = 'read' | 'reading' | 'want'
export type UserBook = {
  id: string
  status: Status
  rating: number | null
  ratings: Record<string, number> // szempontonként 1–5, lásd lib/ratings.ts
  note: string | null
  page_count?: number | null
  current_page?: number | null
  started_at?: string | null
  finished_at?: string | null
  quote?: string | null // review->>quote (megosztható kártyához)
  moods?: string[] | null // review->moods (hangulat-címkék)
  hidden?: boolean // a barátok elől is rejtett
  book: Book
}
export const LANGS: Record<string, string> = {
  hun: 'Magyar', eng: 'Angol', ger: 'Német', fre: 'Francia', spa: 'Spanyol',
  ita: 'Olasz', rus: 'Orosz', slo: 'Szlovák', rum: 'Román', pol: 'Lengyel',
}
// ISO 639-2 → ISO 639-1 (a Wikidata és a Google Books kétbetűs kódokat használ)
export const ISO1: Record<string, string> = {
  hun: 'hu', eng: 'en', ger: 'de', fre: 'fr', spa: 'es',
  ita: 'it', rus: 'ru', slo: 'sk', rum: 'ro', pol: 'pl',
}

// Tag azonosítása felhasználónévvel vagy e-mail-címmel (a szerver mindkettőt elfogadja)
export const memberInput = (v: string) => {
  const s = v.trim().toLowerCase()
  return s.includes('@') ? s.replace(/[^a-z0-9._%+\-@]/g, '') : s.replace(/[^a-z0-9_]/g, '')
}
