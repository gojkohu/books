import { supabase, type Status } from './supabase'
import type { OLResult } from './openlibrary'
import { readLink } from './bookline'
import { googleCover } from './covers'

// Könyv megkeresése vagy felvétele a közös books táblába (keresés, ajánló, link egyaránt ezt használja)
export async function ensureBook(found: OLResult): Promise<string> {
  let b = found
  // Bookline-találat: az adatlapról ISBN és nagy borító → közös könyvsor a linkes felvétellel
  if (b.source === 'bookline') {
    try {
      const d = await readLink(`https://bookline.hu${b.source_id}`)
      if (d.isbn) b = { ...b, source: 'isbn', source_id: d.isbn, cover_url: d.cover_url ?? b.cover_url,
        first_publish_year: d.first_publish_year ?? b.first_publish_year }
    } catch { /* marad a keresési találat adata */ }
  }
  const find = () => supabase.from('books').select('id')
    .eq('source', b.source).eq('source_id', b.source_id).maybeSingle()
  const { data: existing } = await find()
  if (existing) return existing.id
  const row = {
    source: b.source, source_id: b.source_id, title: b.title, authors: b.authors,
    cover_url: b.cover_url ?? await googleCover(b.title, b.authors[0]),
    languages: b.languages, first_publish_year: b.first_publish_year,
  }
  const { data, error } = await supabase.from('books').insert(row).select('id').single()
  if (data) return data.id
  const { data: again } = await find() // párhuzamos felvétel esetén
  if (again) return again.id
  throw new Error(error?.message ?? 'A könyv mentése nem sikerült')
}

export async function addToShelf(userId: string, b: OLResult, status: Status) {
  const book_id = await ensureBook(b)
  const { error } = await supabase.from('user_books').upsert({ user_id: userId, book_id, status }, { onConflict: 'user_id,book_id' })
  if (error) throw new Error(error.message)
}
