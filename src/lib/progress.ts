import { supabase, type Status } from './supabase'

export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

type Dates = { status: Status; started_at?: string | null; finished_at?: string | null; page_count?: number | null; current_page?: number | null }

// Polcváltáskor a dátumok maguktól kitöltődnek: „olvasom” → kezdés ma, „kiolvastam” → befejezés ma
// és a haladás 100%. A már megadott dátumot nem írjuk felül.
export function statusPatch(ub: Dates, status: Status) {
  const p: Partial<Dates> = { status }
  if (status !== 'want' && !ub.started_at) p.started_at = today()
  if (status === 'read') {
    if (!ub.finished_at) p.finished_at = today()
    if (ub.page_count) p.current_page = ub.page_count
  }
  return p
}

export function percent(current?: number | null, total?: number | null) {
  if (!total || current == null) return null
  return Math.max(0, Math.min(100, Math.round((current / total) * 100)))
}

// Haladás mentése: frissíti a könyvet és naplózza a mai olvasást (ebből lesz a napi statisztika)
export async function saveProgress(userBookId: string, prev: number | null | undefined, page: number, pageCount: number | null) {
  const patch: Record<string, unknown> = { current_page: page, page_count: pageCount, updated_at: new Date().toISOString() }
  const { error } = await supabase.from('user_books').update(patch).eq('id', userBookId)
  if (error) return error.message
  const read = page - (prev ?? 0)
  if (read !== 0) {
    await supabase.from('reading_log').insert({ user_book_id: userBookId, page, pages_read: read })
  }
  return null
}
