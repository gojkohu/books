// Google Books: keresési forrás és tartalék borító. Kulcs nélkül a Google közös napi
// kerete rendszeresen elfogy (429), ezért csak saját, HTTP-referrerre korlátozott,
// ingyenes kulccsal használjuk (VITE_GOOGLE_BOOKS_KEY). Kulcs nélkül kimarad.
import { ISO1 } from './supabase'
import type { OLResult } from './openlibrary'

const KEY = import.meta.env.VITE_GOOGLE_BOOKS_KEY as string | undefined
const ISO2 = Object.fromEntries(Object.entries(ISO1).map(([k, v]) => [v, k]))

async function volumes(params: Record<string, string>, signal?: AbortSignal): Promise<any[]> {
  if (!KEY) return []
  const p = new URLSearchParams({ ...params, printType: 'books', key: KEY })
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${p}`, { signal })
  if (!res.ok) return []
  return (await res.json()).items ?? []
}

function thumb(info: any): string | null {
  const url: string | undefined = info?.imageLinks?.thumbnail ?? info?.imageLinks?.smallThumbnail
  return url ? url.replace(/^http:/, 'https:').replace('&edge=curl', '') : null
}

export async function searchGoogle(q: string, languages: string[], signal?: AbortSignal): Promise<OLResult[]> {
  const codes = languages.map(l => ISO1[l]).filter(Boolean)
  const params: Record<string, string> = { q, maxResults: '20' }
  if (codes.length === 1) params.langRestrict = codes[0]
  const items = await volumes(params, signal)
  return items
    .filter(i => i.volumeInfo?.title && (codes.length < 2 || codes.includes(i.volumeInfo.language)))
    .map(i => ({
      source: 'google',
      source_id: i.id as string,
      title: i.volumeInfo.title as string,
      authors: i.volumeInfo.authors ?? [],
      cover_url: thumb(i.volumeInfo),
      languages: i.volumeInfo.language ? [ISO2[i.volumeInfo.language] ?? i.volumeInfo.language] : [],
      first_publish_year: parseInt(i.volumeInfo.publishedDate ?? '', 10) || null,
    }))
}

// Tartalék borító egy másik forrásból származó találathoz
export async function googleCover(title: string, author?: string): Promise<string | null> {
  const terms = [`intitle:${title}`]
  if (author) terms.push(`inauthor:${author}`)
  try {
    for (const i of await volumes({ q: terms.join(' '), maxResults: '5' })) {
      const url = thumb(i.volumeInfo)
      if (url) return url
    }
  } catch { /* hálózati hiba: marad borító nélkül */ }
  return null
}
