import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, type UserBook } from '../lib/supabase'
import Stars from '../components/Stars'
import RatingDetails from '../components/RatingDetails'
import ShelfBoard from '../components/ShelfBoard'
import { FEELINGS, moodLabel, type Review } from '../lib/review'
import { percent } from '../lib/progress'
import Translated from '../components/Translated'

type Row = UserBook & { review: Review; owner_name: string }

// Egy barát polca – csak azt mutatja, amit a barát megoszt (a többi mező üresen jön a szerverről)
export default function FriendShelf({ userId }: { userId: string }) {
  const { username } = useParams()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState<Row | null>(null)
  const [info, setInfo] = useState('')

  useEffect(() => {
    supabase.rpc('friend_shelf', { p_username: username ?? '' }).then(({ data, error }) => {
      if (error) return setErr(error.message)
      setRows((data ?? []) as Row[])
    })
  }, [username])

  async function wantIt(b: Row) {
    const { error } = await supabase.from('user_books').upsert(
      { user_id: userId, book_id: b.book.id, status: 'want' }, { onConflict: 'user_id,book_id', ignoreDuplicates: true })
    setInfo(error ? error.message : '✔ Az olvasandó polcodon (ha még nem volt rajta)')
  }

  if (err) return <section className="jcard" style={{ marginTop: 20 }}><p>{err}</p><Link to="/baratok">← Barátaim</Link></section>
  if (!rows) return <p className="center">Betöltés…</p>
  const name = rows[0]?.owner_name ?? username
  const r = open?.review ?? {}
  const feelings = FEELINGS.filter(f => r.feelings?.includes(f.key))
  const pct = open ? percent(open.current_page, open.page_count) : null

  return (
    <>
      <div className="journal-bar"><Link to="/baratok">← Barátaim</Link></div>
      <h1 className="stats-title">📚 {name} polca</h1>
      {rows.length === 0 ? <p className="muted">Még üres a polca (vagy semmit nem oszt meg).</p>
        : <ShelfBoard items={rows} onOpen={b => { setOpen(b as Row); setInfo('') }} />}

      {open && (
        <div className="modal" onClick={() => setOpen(null)}>
          <div className="card" onClick={e => e.stopPropagation()}>
            <div className="detail">
              {open.book.cover_url && <img src={open.book.cover_url} alt="" />}
              <div><h3>{open.book.title}</h3><p>{open.book.authors.join(', ')}</p></div>
            </div>
            {open.status === 'reading' && pct != null && (
              <div className="buddy-bar"><span className="who">Haladás</span><div className="progress-bar"><i style={{ width: `${pct}%` }} /></div><span className="val">{pct}%</span></div>
            )}
            {open.rating != null && <div className="overall"><span>Összbenyomás</span><Stars value={Number(open.rating)} /></div>}
            <RatingDetails value={open.ratings} />
            {open.note && <Translated as="blockquote" text={open.note} />}
            {(feelings.length > 0 || (r.moods?.length ?? 0) > 0) && (
              <div className="pills">
                {feelings.map(f => <span key={f.key} className="pill">{f.emoji} {f.label}</span>)}
                {r.moods?.map(m => <span key={m} className="pill">{moodLabel(m)}</span>)}
              </div>
            )}
            {r.quote && <Translated as="blockquote" className="friend-quote" text={r.quote} />}
            {r.summary && <Translated as="p" text={r.summary} />}
            {r.loved && <Translated as="p" className="hint" text={r.loved} />}
            {r.recommend && <p className="hint">Ajánlaná: {r.recommend === 'yes' ? 'igen 💛' : r.recommend === 'maybe' ? 'talán' : 'nem igazán'}</p>}
            {r.recommend_to && <Translated as="p" className="hint" text={r.recommend_to} />}
            <button className="primary" onClick={() => wantIt(open)}>Olvasandó polcomra</button>
            {info && <p className="msg">{info}</p>}
            <button onClick={() => setOpen(null)}>Bezár</button>
          </div>
        </div>
      )}
    </>
  )
}
