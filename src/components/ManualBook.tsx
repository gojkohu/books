import { useState } from 'react'
import type { Status } from '../lib/supabase'
import type { OLResult } from '../lib/openlibrary'

export type Draft = {
  title: string
  authors: string[]
  cover_url: string | null
  first_publish_year: number | null
  isbn?: string | null
  url?: string
}

// Kézi / linkből kitöltött könyvfelvétel: minden mező szerkeszthető mentés előtt.
export default function ManualBook({ initial, onAdd, onCancel }: {
  initial: Draft
  onAdd: (b: OLResult, status: Status) => Promise<boolean>
  onCancel: () => void
}) {
  const [title, setTitle] = useState(initial.title)
  const [authors, setAuthors] = useState(initial.authors.join(', '))
  const [year, setYear] = useState(initial.first_publish_year?.toString() ?? '')
  const [cover, setCover] = useState(initial.cover_url ?? '')
  const [isbn, setIsbn] = useState(initial.isbn ?? '')
  const [done, setDone] = useState(false)
  const [badCover, setBadCover] = useState(false)

  async function add(status: Status) {
    const cleanIsbn = isbn.replace(/[^0-9X]/gi, '')
    const book: OLResult = {
      // ISBN alapján közös könyvsor, különben egyedi kézi bejegyzés
      source: cleanIsbn ? 'isbn' : 'manual',
      source_id: cleanIsbn || crypto.randomUUID(),
      title: title.trim(),
      authors: authors.split(',').map(a => a.trim()).filter(Boolean),
      cover_url: cover.trim() && !badCover ? cover.trim() : null,
      languages: [],
      first_publish_year: parseInt(year, 10) || null,
    }
    if (await onAdd(book, status)) setDone(true)
  }

  if (done) return <div className="card manual"><em>✔ „{title}” a polcodra került.</em>
    <button className="link" onClick={onCancel}>Bezár</button></div>

  return (
    <div className="card manual">
      <strong>{initial.url ? 'Könyv a linkből' : 'Könyv kézi felvétele'}</strong>
      <div className="manual-grid">
        {cover && !badCover
          ? <img src={cover} alt="" onError={() => setBadCover(true)} onLoad={() => setBadCover(false)} />
          : <div className="noimg" />}
        <div className="stack">
          <input placeholder="Cím *" value={title} onChange={e => setTitle(e.target.value)} />
          <input placeholder="Szerző(k), vesszővel elválasztva" value={authors} onChange={e => setAuthors(e.target.value)} />
          <div className="row">
            <input placeholder="Év" inputMode="numeric" value={year} onChange={e => setYear(e.target.value)} style={{ maxWidth: 90 }} />
            <input placeholder="ISBN (nem kötelező)" value={isbn} onChange={e => setIsbn(e.target.value)} />
          </div>
          <input placeholder="Borítókép linkje (nem kötelező)" value={cover}
            onChange={e => { setCover(e.target.value); setBadCover(false) }} />
        </div>
      </div>
      <div className="row">
        <button disabled={!title.trim()} onClick={() => add('read')}>Elolvastam</button>
        <button disabled={!title.trim()} onClick={() => add('reading')}>Olvasom</button>
        <button disabled={!title.trim()} onClick={() => add('want')}>Olvasandó</button>
        <button className="link" onClick={onCancel}>Mégse</button>
      </div>
    </div>
  )
}
