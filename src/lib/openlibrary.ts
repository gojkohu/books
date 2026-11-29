import type { Book } from './supabase'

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
    source_id: d.key as string,
    title: d.title as string,
    authors: d.author_name ?? [],
    cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
    languages: d.language ?? [],
    first_publish_year: d.first_publish_year ?? null,
  }))
}
