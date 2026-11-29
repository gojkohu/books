import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, type Status } from '../lib/supabase'
import { searchBooks, type OLResult } from '../lib/openlibrary'
import { googleCover } from '../lib/covers'

export default function Search({ userId }: { userId: string }) {
  const [q, setQ] = useState('')
  const [langs, setLangs] = useState<string[]>([])
  const [results, setResults] = useState<OLResult[]>([])
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState<Record<string, boolean>>({})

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
    let found: OLResult[]
    try {
      found = await searchBooks(query, langs, ctrl.signal)
    } catch {
      return // megszakítva vagy hálózati hiba
    } finally {
      if (pending.current === ctrl) setBusy(false)
    }
    if (ctrl.signal.aborted) return
    setResults(found)
    // borító nélküli találatokhoz tartalék borító a Google Books-ból (a háttérben)
    for (const b of found.filter(r => !r.cover_url)) {
      googleCover(b.title, b.authors[0]).then(url => {
        if (url && !ctrl.signal.aborted)
          setResults(rs => rs.map(r => r.source_id === b.source_id ? { ...r, cover_url: url } : r))
      })
    }
  }, [langs])

  // Gyors előszűrő: gépelés közben, rövid szünet után automatikusan keres
  useEffect(() => {
    const query = q.trim()
    if (query.length < 3) return
    const t = setTimeout(() => run(query), 400)
    return () => clearTimeout(t)
  }, [q, run])

  function go(e: React.FormEvent) {
    e.preventDefault()
    if (q.trim()) run(q.trim())
  }

  // A könyv sorát csak egyszer hozzuk létre; ha már létezik (más felvette), azt használjuk.
  async function bookId(b: OLResult): Promise<string> {
    const find = () => supabase.from('books').select('id')
      .eq('source', 'openlibrary').eq('source_id', b.source_id).maybeSingle()
    const { data: existing } = await find()
    if (existing) return existing.id
    const cover_url = b.cover_url ?? await googleCover(b.title, b.authors[0])
    const { data, error } = await supabase.from('books').insert({ ...b, cover_url }).select('id').single()
    if (data) return data.id
    const { data: again } = await find() // párhuzamos felvétel esetén
    if (again) return again.id
    throw new Error(error?.message ?? 'A könyv mentése nem sikerült')
  }

  async function add(b: OLResult, status: Status) {
    try {
      const book_id = await bookId(b)
      const { error } = await supabase.from('user_books').upsert(
        { user_id: userId, book_id, status }, { onConflict: 'user_id,book_id' })
      if (error) throw new Error(error.message)
      setAdded(a => ({ ...a, [b.source_id]: true }))
    } catch (e) {
      alert((e as Error).message)
    }
  }

  return (
    <>
      <form onSubmit={go} className="row">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Cím vagy szerző…" />
        <button className="primary" disabled={busy}>{busy ? '…' : 'Keresés'}</button>
      </form>
      <p className="hint">Nyelvszűrő: {langs.join(', ') || 'nincs'} (a Beállításokban módosítható)</p>
      <ul className="results">
        {results.map(b => (
          <li key={b.source_id}>
            {b.cover_url ? <img src={b.cover_url} alt="" /> : <div className="noimg" />}
            <div>
              <strong>{b.title}</strong>
              <div>{b.authors.join(', ')} {b.first_publish_year && `· ${b.first_publish_year}`}</div>
              {added[b.source_id] ? <em>✔ Hozzáadva</em> : (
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
