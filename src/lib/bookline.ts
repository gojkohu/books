// Bookline: a magyar kiadások forrása, a saját Workerünkön keresztül (/api/search, /api/link).
import type { OLResult } from './openlibrary'
import type { Draft } from '../components/ManualBook'

export async function searchBookline(q: string, languages: string[], signal?: AbortSignal): Promise<OLResult[]> {
  // magyar könyvesbolt: csak akkor kérdezzük, ha a magyar a választott nyelvek között van
  if (languages.length && !languages.includes('hun')) return []
  const res = await fetch(`/api/search?${new URLSearchParams({ q })}`, { signal })
  if (!res.ok) return []
  return res.json()
}

// Egy könyv-adatlap beolvasása (cím, szerző, nagy borító, ISBN)
export async function readLink(url: string, signal?: AbortSignal): Promise<Draft> {
  const res = await fetch(`/api/link?${new URLSearchParams({ url })}`, { signal })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'Nem sikerült beolvasni a linket')
  return data as Draft
}
