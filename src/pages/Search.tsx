import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, type Status } from '../lib/supabase'
import { searchBooks, type OLResult } from '../lib/openlibrary'
import { searchWikidata } from '../lib/wikidata'
import { googleCover, searchGoogle } from '../lib/covers'
import ManualBook, { type Draft } from '../components/ManualBook'
import { readLink, searchBookline } from '../lib/bookline'

type Source = (q: string, langs: string[], signal?: AbortSignal) => Promise<OLResult[]>
// Sorrend = megjelenítési elsőbbség: a Wikidata adja a művek pontos magyar címét,
// a Bookline a friss magyar kiadásokat, az Open Library a nagy (főleg angol) katalógust,
// a Google Books (ha van kulcs) a többit.
const SOURCES: Source[] = [searchWikidata, searchBookline, searchBooks, searchGoogle]

const keyOf = (b: OLResult) => `${b.source}:${b.source_id}`
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '')
const sameBook = (b: OLResult) => `${norm(b.title)}|${norm(b.authors[0]?.split(' ').pop() ?? '')}`

// Forrásonkénti listák összefésülése; azonos mű (azonosító vagy cím+szerző) csak egyszer
function merge(lists: OLResult[][]): OLResult[] {
  const seen = new Set<string>()
  const out: OLResult[] = []
  for (const b of lists.flat()) {
    const k1 = keyOf(b), k2 = sameBook(b)
    if (seen.has(k1) || seen.has(k2)) continue
    seen.add(k1); seen.add(k2)
    out.push(b)
  }
  return out
}

export default function Search({ userId }: { userId: string }) {
  const [q, setQ] = useState('')
  const [langs, setLangs] = useState<string[]>([])
  const [results, setResults] = useState<OLResult[]>([])
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState<Record<string, boolean>>({})
  const [draft, setDraft] = useState<Draft | null>(null)
  const [draftNo, setDraftNo] = useState(0)
  const [linkErr, setLinkErr] = useState('')
  const isUrl = /^https?:\/\//i.test(q.trim())

  function openDraft(d: Draft) { setDraft(d); setDraftNo(n => n + 1) }

  useEffect(() => {
    supabase.from('profiles').select('languages').eq('id', userId).single()
      .then(({ data }) => setLangs(data?.languages ?? []))
  }, [userId])

  const pending = useRef<AbortController | null>(null)

  const run = useCallback(async (query: string) => {
    pending.current?.abort() // csak a legutóbbi keresés eredménye számít
    const ctrl = new AbortController()
    pending.current = ctrl
    setBusy(true)
    const lists: OLResult[][] = SOURCES.map(() => [])
    // minden forrás eredménye azonnal megjelenik, ahogy megérkezik
    await Promise.allSettled(SOURCES.map((src, i) =>
      src(query, langs, ctrl.signal).then(r => {
        if (ctrl.signal.aborted) return
        lists[i] = r
        setResults(merge(lists))
      })))
    if (pending.current === ctrl) setBusy(false)
    if (ctrl.signal.aborted) return
    // borító nélküli találatokhoz tartalék borító a Google Books-ból (a háttérben)
    for (const b of merge(lists).filter(r => !r.cover_url)) {
      googleCover(b.title, b.authors[0]).then(url => {
        if (url && !ctrl.signal.aborted)
          setResults(rs => rs.map(r => keyOf(r) === keyOf(b) ? { ...r, cover_url: url } : r))
      })
    }
  }, [langs])

  // Könyvesbolt/katalógus link (Bookline, Libri, Moly…) → kitöltött felvételi űrlap
  const lookupLink = useCallback(async (url: string) => {
    pending.current?.abort()
    setBusy(true); setLinkErr('')
    try {
      const data = await readLink(url)
      setResults([])
      openDraft(data)
    } catch (e) {
      setLinkErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }, [])

  // Gyors előszűrő: gépelés közben, rövid szünet után automatikusan keres
  useEffect(() => {
    const query = q.trim()
    if (query.length < 3) return
    const t = setTimeout(() => (/^https?:\/\//i.test(query) ? lookupLink(query) : run(query)), 400)
    return () => clearTimeout(t)
  }, [q, run, lookupLink])

  function go(e: React.FormEvent) {
    e.preventDefault()
    const query = q.trim()
    if (query) (isUrl ? lookupLink(query) : run(query))
  }

  // A könyv sorát csak egyszer hozzuk létre; ha már létezik (más felvette), azt használjuk.
  async function bookId(found: OLResult): Promise<string> {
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

  async function add(b: OLResult, status: Status): Promise<boolean> {
    try {
      const book_id = await bookId(b)
      const { error } = await supabase.from('user_books').upsert(
        { user_id: userId, book_id, status }, { onConflict: 'user_id,book_id' })
      if (error) throw new Error(error.message)
      setAdded(a => ({ ...a, [keyOf(b)]: true }))
      return true
    } catch (e) {
      alert((e as Error).message)
      return false
    }
  }

  return (
    <>
      <form onSubmit={go} className="row">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Cím, szerző vagy a könyv linkje…" />
        <button className="primary" disabled={busy}>{busy ? '…' : isUrl ? 'Beolvasás' : 'Keresés'}</button>
      </form>
      <p className="hint">
        Nyelvszűrő: {langs.join(', ') || 'nincs'} (a Beállításokban módosítható).{' '}
        Nem találod? Másold be a könyv linkjét (Bookline, Libri, Moly…), vagy{' '}
        <button className="link inline" onClick={() => openDraft({
          title: isUrl ? '' : q.trim(), authors: [], cover_url: null, first_publish_year: null,
        })}>vedd fel kézzel</button>.
      </p>
      {linkErr && <p className="msg">⚠ {linkErr}</p>}
      {draft && <ManualBook key={draftNo} initial={draft} onAdd={add} onCancel={() => setDraft(null)} />}
      <ul className="results">
        {results.map(b => (
          <li key={keyOf(b)}>
            {b.cover_url ? <img src={b.cover_url} alt="" /> : <div className="noimg" />}
            <div>
              <strong>{b.title}</strong>
              <div>{b.authors.join(', ')} {b.first_publish_year && `· ${b.first_publish_year}`}</div>
              {added[keyOf(b)] ? <em>✔ Hozzáadva</em> : (
                <div className="row">
                  <button onClick={() => add(b, 'read')}>Elolvastam</button>
                  <button onClick={() => add(b, 'reading')}>Olvasom</button>
                  <button onClick={() => add(b, 'want')}>Olvasandó</button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
