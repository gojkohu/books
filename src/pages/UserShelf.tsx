import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase, type UserBook } from '../lib/supabase'
import Stars from '../components/Stars'
import RatingDetails from '../components/RatingDetails'
import ShelfBoard from '../components/ShelfBoard'
import Translated from '../components/Translated'

export default function UserShelf({ userId }: { userId: string }) {
  const { username } = useParams()
  const [state, setState] = useState<'loading' | 'missing' | 'ok'>('loading')
  const [name, setName] = useState('')
  const [items, setItems] = useState<UserBook[]>([])
  const [open, setOpen] = useState<UserBook | null>(null)
  const [info, setInfo] = useState('')

  useEffect(() => {
    setState('loading')
    ;(async () => {
      const { data: p } = await supabase.from('profiles')
        .select('id,display_name,username').eq('username', username ?? '').maybeSingle()
      if (!p) return setState('missing')
      setName(p.display_name || p.username)
      const { data } = await supabase.from('user_books')
        .select('id,status,rating,ratings,note,book:books(*)')
        .eq('user_id', p.id).order('updated_at', { ascending: false })
      setItems((data ?? []) as unknown as UserBook[])
      setState('ok')
    })()
  }, [username])

  async function wantIt(ub: UserBook) {
    const { error } = await supabase.from('user_books').upsert(
      { user_id: userId, book_id: ub.book.id, status: 'want' },
      { onConflict: 'user_id,book_id', ignoreDuplicates: true })
    setInfo(error ? error.message : '✔ Az olvasandó polcodon (ha még nem volt rajta)')
  }

  if (state === 'loading') return <p>Betöltés…</p>
  if (state === 'missing') return <p>Ez a polc nem található, vagy a tulajdonosa nem tette nyilvánossá. <Link to="/">Vissza</Link></p>

  return (
    <>
      <h1>📚 {name} polca</h1>
      <ShelfBoard items={items} onOpen={b => { setOpen(b); setInfo('') }} />
      {open && (
        <div className="modal" onClick={() => setOpen(null)}>
          <div className="card" onClick={e => e.stopPropagation()}>
            <h3>{open.book.title}</h3>
            <p>{open.book.authors.join(', ')}</p>
            <Stars value={open.rating} />
            <RatingDetails value={open.ratings} />
            {open.note && <Translated as="blockquote" text={open.note} />}
            <button className="primary" onClick={() => wantIt(open)}>Olvasandó polcomra</button>
            {info && <p className="msg">{info}</p>}
            <button onClick={() => setOpen(null)}>Bezár</button>
          </div>
        </div>
      )}
    </>
  )
}
