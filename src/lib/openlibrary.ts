import type { Book } from './supabase'

// Keresési találat bármelyik forrásból (még nincs adatbázis-azonosítója)
export type OLResult = Omit<Book, 'id'>

export async function searchBooks(q: string, languages: string[], signal?: AbortSignal): Promise<OLResult[]> {
  const params = new URLSearchParams({
    q,
    limit: '24',
    fields: 'key,title,author_name,cover_i,language,first_publish_year',
  })
  // a nyelvszűrés a profilban megadott nyelvekre
  if (languages.length) {
    params.set('q', `${q} AND (${languages.map(l => `language:${l}`).join(' OR ')})`)
  }
  const res = await fetch(`https://openlibrary.org/search.json?${params}`, { signal })
  if (!res.ok) throw new Error('Keresési hiba')
  const data = await res.json()
  return data.docs.map((d: any) => ({
    source: 'openlibrary',
    source_id: d.key as string,
    title: d.title as string,
    authors: d.author_name ?? [],
    cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
    languages: d.language ?? [],
    first_publish_year: d.first_publish_year ?? null,
  }))
}

// Egy Open Library mű (pl. OL46125W) első borítója
export async function olWorkCover(olid: string, signal?: AbortSignal): Promise<string | null> {
  try {
    const res = await fetch(`https://openlibrary.org/works/${olid}.json`, { signal })
    if (!res.ok) return null
    const id = ((await res.json()).covers ?? []).find((c: number) => c > 0)
    return id ? `https://covers.openlibrary.org/b/id/${id}-M.jpg` : null
  } catch {
    return null
  }
}
