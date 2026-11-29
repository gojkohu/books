import { useCallback, useEffect, useState } from 'react'
import { supabase, type Status, type UserBook } from '../lib/supabase'
import Stars from '../components/Stars'

const SHELVES: { status: Status; title: string }[] = [
  { status: 'read', title: 'Elolvasott könyvek' },
  { status: 'reading', title: 'Épp olvasom' },
  { status: 'want', title: 'Olvasandó' },
]

function hue(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360
  return h
}

export default function Shelf({ userId }: { userId: string }) {
  const [items, setItems] = useState<UserBook[]>([])
  const [open, setOpen] = useState<UserBook | null>(null)

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('user_books')
      .select('id,status,rating,note,book:books(*)')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
    setItems((data ?? []) as unknown as UserBook[])
  }, [userId])
  useEffect(() => { load() }, [load])

  async function save(ub: UserBook, patch: Partial<Pick<UserBook, 'rating' | 'note' | 'status'>>) {
    await supabase.from('user_books').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', ub.id)
    setOpen({ ...ub, ...patch })
    load()
  }
  async function remove(ub: UserBook) {
    await supabase.from('user_books').delete().eq('id', ub.id)
    setOpen(null)
    load()
  }

  return (
    <>
      {SHELVES.map(s => {
        const list = items.filter(i => i.status === s.status)
        return (
          <section key={s.status}>
            <h2>{s.title} <small>({list.length})</small></h2>
            <div className="shelf">
              {list.length === 0 && <em className="empty">Még üres – keress könyvet!</em>}
              {list.map(i => (
                <button key={i.id} className="book" onClick={() => setOpen(i)} title={i.book.title}>
                  {i.book.cover_url
                    ? <img src={i.book.cover_url} alt={i.book.title} loading="lazy" />
                    : <span className="spine" style={{ background: `hsl(${hue(i.book.title)} 45% 35%)` }}>{i.book.title}</span>}
                </button>
              ))}
            </div>
          </section>
        )
      })}

      {open && (
        <div className="modal" onClick={() => setOpen(null)}>
          <div className="card" onClick={e => e.stopPropagation()}>
            <h3>{open.book.title}</h3>
            <p>{open.book.authors.join(', ')} {open.book.first_publish_year && `(${open.book.first_publish_year})`}</p>
            <select value={open.status} onChange={e => save(open, { status: e.target.value as Status })}>
              {SHELVES.map(s => <option key={s.status} value={s.status}>{s.title}</option>)}
            </select>
            <Stars value={open.rating} onChange={n => save(open, { rating: n })} />
            <textarea placeholder="Saját rövid leírás, gondolatok…" defaultValue={open.note ?? ''}
              onBlur={e => e.target.value !== (open.note ?? '') && save(open, { note: e.target.value })} />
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
