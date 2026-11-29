import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)

export type Book = {
  id: string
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
  note: string | null
  book: Book
}
export const LANGS: Record<string, string> = {
  hun: 'Magyar', eng: 'Angol', ger: 'Német', fre: 'Francia', spa: 'Spanyol',
  ita: 'Olasz', rus: 'Orosz', slo: 'Szlovák', rum: 'Román', pol: 'Lengyel',
}
