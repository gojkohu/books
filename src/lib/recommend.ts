import type { OLResult } from './openlibrary'
import { searchBookline } from './bookline'
import { supabase } from './supabase'

// Könyvajánló az olvasott és jól értékelt könyvek alapján, ingyenes forrásokból
// (Open Library szerző- és témakeresés, magyar olvasóknak Bookline szerzőkeresés).

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '')
export const bookKey = (title: string, author?: string) => `${norm(title).slice(0, 40)}|${norm(author?.split(' ').pop() ?? '')}`

function mapDocs(docs: any[]): OLResult[] {
  return docs.filter(d => d.title).map(d => ({
    source: 'openlibrary', source_id: d.key as string, title: d.title as string,
    authors: d.author_name ?? [],
    cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
    languages: d.language ?? [], first_publish_year: d.first_publish_year ?? null,
  }))
}

async function ol(q: string, languages: string[], sort?: string, limit = 30, signal?: AbortSignal) {
  const params = new URLSearchParams({ q, limit: String(limit), fields: 'key,title,author_name,cover_i,language,first_publish_year' })
  if (languages.length) params.set('q', `${q} AND (${languages.map(l => `language:${l}`).join(' OR ')})`)
  if (sort) params.set('sort', sort)
  try {
    const res = await fetch(`https://openlibrary.org/search.json?${params}`, { signal })
    if (!res.ok) return []
    return mapDocs((await res.json()).docs ?? [])
  } catch { return [] }
}

// Egy szerző könyvei (legújabbak elöl); magyar olvasónak a Bookline magyar kiadásai is
export async function byAuthor(name: string, languages: string[], signal?: AbortSignal): Promise<OLResult[]> {
  const surname = norm(name.split(' ').pop() ?? '')
  const [a, b] = await Promise.all([
    ol(`author:"${name.replace(/"/g, '')}"`, languages, 'new', 30, signal),
    languages.includes('hun') ? searchBookline(name, languages, signal).catch(() => []) : Promise.resolve([]),
  ])
  const fromBookline = b.filter(x => x.authors.some(au => norm(au).includes(surname)))
  return dedupe([...fromBookline, ...a])
}

// Túl általános Open Library-témák, amelyek nem segítenek az ajánlásban
const GENERIC = /fiction|literature|accessible|protected|daisy|large type|in library|nyt:|open library|staff picks|reading level|english|history and criticism|translations|^\d|textbooks|juvenile/i

export async function subjectsOf(workKey: string, signal?: AbortSignal): Promise<string[]> {
  try {
    const res = await fetch(`https://openlibrary.org${workKey}.json`, { signal })
    if (!res.ok) return []
    const subj: string[] = (await res.json()).subjects ?? []
    return subj.filter(s => !GENERIC.test(s) && s.length < 40).slice(0, 4)
  } catch { return [] }
}

export async function bySubject(subject: string, languages: string[], signal?: AbortSignal) {
  return ol(`subject:"${subject.replace(/"/g, '')}"`, languages, 'rating', 24, signal)
}

export function dedupe(list: OLResult[]) {
  const seen = new Set<string>()
  return list.filter(b => { const k = bookKey(b.title, b.authors[0]); if (seen.has(k)) return false; seen.add(k); return true })
}

// Új könyvek a követett szerzőktől (az utolsó 2 évben megjelent, még nincs a polcon és még nem láttad)
export async function newFromFollowed(userId: string, languages: string[], owned: Set<string>, signal?: AbortSignal) {
  const [{ data: follows }, { data: seen }] = await Promise.all([
    supabase.from('followed_authors').select('name').eq('user_id', userId),
    supabase.from('seen_new_books').select('key').eq('user_id', userId),
  ])
  const seenSet = new Set((seen ?? []).map(s => s.key))
  const minYear = new Date().getFullYear() - 1
  const out: (OLResult & { key: string; fresh: boolean })[] = []
  for (const f of (follows ?? []).slice(0, 12)) {
    const books = await ol(`author:"${f.name.replace(/"/g, '')}"`, languages, 'new', 10, signal)
    for (const b of books) {
      if (!b.first_publish_year || b.first_publish_year < minYear) continue
      const key = bookKey(b.title, b.authors[0])
      if (owned.has(key)) continue
      out.push({ ...b, key, fresh: !seenSet.has(key) })
    }
  }
  return out
}

// Jelvény a menüben: hány új (még nem látott) könyv jelent meg a követett szerzőktől.
// Naponta legfeljebb kétszer kérdezzük le (a böngészőben tárolt számláló csak gyorsítás).
export async function newBooksBadge(userId: string): Promise<number> {
  const cacheKey = `newbooks:${userId}`
  try {
    const c = JSON.parse(localStorage.getItem(cacheKey) ?? 'null')
    if (c && Date.now() - c.t < 12 * 3600e3) return c.n
  } catch { /* nincs gyorsítótár */ }
  const [{ data: prof }, { data: mine }] = await Promise.all([
    supabase.from('profiles').select('languages').eq('id', userId).single(),
    supabase.from('user_books').select('book:books(title,authors)').eq('user_id', userId),
  ])
  const owned = new Set((mine ?? []).map((r: any) => bookKey(r.book.title, r.book.authors[0])))
  const list = await newFromFollowed(userId, prof?.languages ?? [], owned)
  const n = list.filter(b => b.fresh).length
  try { localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), n })) } catch { /* ok */ }
  return n
}
export const clearBadgeCache = (userId: string) => { try { localStorage.removeItem(`newbooks:${userId}`) } catch { /* ok */ } }
