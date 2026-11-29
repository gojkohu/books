import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Translated from '../components/Translated'

type Rec = {
  id: string; seen: boolean; message: string | null; created_at: string
  from_name: string; from_username: string | null
  book_id: string; title: string; authors: string[]; cover_url: string | null
}

export default function Inbox({ userId }: { userId: string }) {
  const [recs, setRecs] = useState<Rec[]>([])
  const [done, setDone] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('my_recommendations')
    if (error) return setErr(error.message)
    setRecs(data as Rec[])
    await supabase.from('recommendations').update({ seen: true }).eq('to_user', userId).eq('seen', false)
  }, [userId])
  useEffect(() => { load() }, [load])

  async function want(r: Rec) {
    const { error } = await supabase.from('user_books').upsert(
      { user_id: userId, book_id: r.book_id, status: 'want' },
      { onConflict: 'user_id,book_id', ignoreDuplicates: true })
    setDone(d => ({ ...d, [r.id]: error ? error.message : '✔ Olvasandó polcon' }))
  }
  async function dismiss(r: Rec) {
    await supabase.from('recommendations').delete().eq('id', r.id)
    setRecs(rs => rs.filter(x => x.id !== r.id))
  }

  return (
    <>
      <h2>Kapott ajánlások</h2>
      {err && <p className="msg">{err}</p>}
      {!err && recs.length === 0 && <em>Még nincs ajánlás.</em>}
      <ul className="results">
        {recs.map(r => (
          <li key={r.id}>
            {r.cover_url ? <img src={r.cover_url} alt="" /> : <div className="noimg" />}
            <div>
              <strong>{r.title}</strong>
              <div>{r.authors.join(', ')}</div>
              <div className="hint">
                Ajánlja: {r.from_username ? <Link to={`/u/${r.from_username}`}>{r.from_name}</Link> : r.from_name}
                {' · '}{new Date(r.created_at).toLocaleDateString('hu-HU')}
              </div>
              {r.message && <Translated as="blockquote" text={r.message} />}
              {done[r.id] ? <em>{done[r.id]}</em> : (
                <div className="row">
                  <button className="primary" onClick={() => want(r)}>Olvasandó polcomra</button>
                  <button onClick={() => dismiss(r)}>Elvetem</button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
