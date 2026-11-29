// Wikidata: ingyenes, kulcs nélküli forrás, amely a művek magyar (és más nyelvű) címét
// is ismeri – pl. „Alapítvány” → Asimov: Foundation. Ha a műnek van Open Library
// azonosítója (P648), azt használjuk, így a borító és a könyv sora is közös lesz.
import { ISO1 } from './supabase'
import { olWorkCover, type OLResult } from './openlibrary'

const API = 'https://www.wikidata.org/w/api.php'

type Entity = {
  id: string
  labels?: Record<string, { value: string }>
  claims?: Record<string, { mainsnak: { datavalue?: { value: any } } }[]>
}

async function wd(params: Record<string, string>, signal?: AbortSignal) {
  const p = new URLSearchParams({ ...params, format: 'json', origin: '*' })
  const res = await fetch(`${API}?${p}`, { signal })
  if (!res.ok) throw new Error('Wikidata hiba')
  return res.json()
}

const values = (e: Entity, prop: string) =>
  (e.claims?.[prop] ?? []).map(c => c.mainsnak.datavalue?.value).filter(v => v != null)

function label(e: Entity | undefined, langs: string[]) {
  if (!e?.labels) return undefined
  for (const l of langs) if (e.labels[l]) return e.labels[l].value
  return Object.values(e.labels)[0]?.value
}

export async function searchWikidata(q: string, languages: string[], signal?: AbortSignal): Promise<OLResult[]> {
  const langs = [...new Set([...languages.map(l => ISO1[l]).filter(Boolean), 'en'])]
  // teljes szöveges keresés címkében és leírásban, csak szerzővel (P50) rendelkező művek
  const s = await wd({ action: 'query', list: 'search', srsearch: `${q} haswbstatement:P50`, srlimit: '8' }, signal)
  const ids: string[] = (s.query?.search ?? []).map((r: { title: string }) => r.title)
  if (!ids.length) return []

  const e = await wd({ action: 'wbgetentities', ids: ids.join('|'), props: 'labels|claims', languages: langs.join('|') }, signal)
  const works: Entity[] = ids.map(id => e.entities?.[id]).filter(Boolean)

  const authorIds = [...new Set(works.flatMap(w => values(w, 'P50').map((v: { id: string }) => v.id)))].slice(0, 50)
  const a = authorIds.length
    ? await wd({ action: 'wbgetentities', ids: authorIds.join('|'), props: 'labels', languages: langs.join('|') }, signal)
    : { entities: {} }

  const out = await Promise.all(works.map(async (w): Promise<OLResult | null> => {
    const title = label(w, langs)
    if (!title) return null
    const olid: string | undefined = values(w, 'P648').find((v: string) => /^OL\d+W$/.test(v))
    const time: string | undefined = values(w, 'P577')[0]?.time
    return {
      source: olid ? 'openlibrary' : 'wikidata',
      source_id: olid ? `/works/${olid}` : w.id,
      title,
      authors: values(w, 'P50').map((v: { id: string }) => label(a.entities?.[v.id], langs)).filter(Boolean) as string[],
      cover_url: olid ? await olWorkCover(olid, signal) : null,
      languages: [],
      first_publish_year: time ? parseInt(time.slice(1, 5), 10) || null : null,
    }
  }))
  return out.filter((r): r is OLResult => r !== null)
}
