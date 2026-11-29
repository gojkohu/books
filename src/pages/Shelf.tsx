import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, type Status, type UserBook } from '../lib/supabase'
import Stars from '../components/Stars'
import ShelfBoard, { SHELVES } from '../components/ShelfBoard'
import Progress from '../components/Progress'
import { statusPatch } from '../lib/progress'

export default function Shelf({ userId }: { userId: string }) {
  const [items, setItems] = useState<UserBook[]>([])
  const [open, setOpen] = useState<UserBook | null>(null)
  const [to, setTo] = useState('')
  const [msg, setMsg] = useState('')
  const [info, setInfo] = useState('')

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('user_books')
      .select('id,status,rating,ratings,note,page_count,current_page,started_at,finished_at,book:books(*)')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
    setItems((data ?? []) as unknown as UserBook[])
  }, [userId])
  useEffect(() => { load() }, [load])

  function openBook(b: UserBook) { setOpen(b); setInfo(''); setTo(''); setMsg('') }

  async function save(ub: UserBook, patch: Partial<Omit<UserBook, 'id' | 'book'>>) {
    await supabase.from('user_books').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', ub.id)
    setOpen({ ...ub, ...patch })
    load()
  }
  async function remove(ub: UserBook) {
    await supabase.from('user_books').delete().eq('id', ub.id)
    setOpen(null)
    load()
  }
  async function recommend(ub: UserBook) {
    const { error } = await supabase.rpc('recommend_book', {
      p_username: to, p_book_id: ub.book.id, p_message: msg,
    })
    setInfo(error ? error.message : '✔ Ajánlás elküldve')
    if (!error) { setTo(''); setMsg('') }
  }

  return (
    <>
      <ShelfBoard items={items} onOpen={openBook} />

      {open && (
        <div className="modal" onClick={() => setOpen(null)}>
          <div className="card" onClick={e => e.stopPropagation()}>
            <div className="detail">
              {open.book.cover_url && <img src={open.book.cover_url} alt="" onError={e => { e.currentTarget.style.display = 'none' }} />}
              <div>
                <h3>{open.book.title}</h3>
                <p>{open.book.authors.join(', ')} {open.book.first_publish_year && `(${open.book.first_publish_year})`}</p>
              </div>
            </div>
            <select value={open.status} onChange={e => save(open, statusPatch(open, e.target.value as Status))}>
              {SHELVES.map(s => <option key={s.status} value={s.status}>{s.title}</option>)}
            </select>
            {open.status === 'want' && (
              <button className="primary big" onClick={() => save(open, statusPatch(open, 'reading'))}>📖 Elkezdtem olvasni</button>
            )}
            {open.status === 'reading' && (
              <>
                <Progress key={open.id} id={open.id} current={open.current_page ?? null} total={open.page_count ?? null}
                  onSaved={p => { setOpen({ ...open, ...p }); load() }} />
                <button className="big" onClick={() => save(open, statusPatch(open, 'read'))}>✅ Kiolvastam</button>
              </>
            )}
            <div className="overall"><span>Összbenyomás</span>
              <Stars value={open.rating} onChange={n => save(open, { rating: n === open.rating ? null : n })} /></div>
            <Link className="journal-link" to={`/konyv/${open.id}`}>📝 Olvasónapló – részletes értékelés, érzések, idézetek…</Link>
            <textarea placeholder="Saját rövid leírás, gondolatok…" defaultValue={open.note ?? ''}
              onBlur={e => e.target.value !== (open.note ?? '') && save(open, { note: e.target.value })} />

            <details>
              <summary>📨 Ajánlom valakinek</summary>
              <div className="stack">
                <input placeholder="Felhasználónév" value={to}
                  onChange={e => setTo(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} />
                <textarea placeholder="Rövid üzenet (nem kötelező)" maxLength={500} value={msg}
                  onChange={e => setMsg(e.target.value)} style={{ minHeight: 60 }} />
                <button className="primary" disabled={to.length < 3} onClick={() => recommend(open)}>Ajánlás küldése</button>
                {info && <p className="msg">{info}</p>}
              </div>
            </details>

            <div className="row">
              <button className="danger" onClick={() => remove(open)}>Törlés a polcról</button>
              <button onClick={() => setOpen(null)}>Bezár</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
