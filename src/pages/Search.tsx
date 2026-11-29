import { useEffect, useState } from 'react'
import { supabase, type Status } from '../lib/supabase'
import { searchBooks, type OLResult } from '../lib/openlibrary'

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

  async function go(e: React.FormEvent) {
    e.preventDefault()
    if (!q.trim()) return
    setBusy(true)
    try { setResults(await searchBooks(q.trim(), langs)) } finally { setBusy(false) }
  }

  async function add(b: OLResult, status: Status) {
    const { data: book, error } = await supabase.from('books')
      .upsert({ ...b }, { onConflict: 'source,source_id' }).select('id').single()
    if (error || !book) return alert(error?.message)
    await supabase.from('user_books').upsert(
      { user_id: userId, book_id: book.id, status }, { onConflict: 'user_id,book_id' })
    setAdded(a => ({ ...a, [b.source_id]: true }))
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
