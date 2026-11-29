import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { memberInput, supabase } from '../lib/supabase'
import { percent } from '../lib/progress'
import { getLang, t } from '../lib/i18n'

type Friend = {
  id: string; status: 'pending' | 'accepted'; incoming: boolean
  name: string | null; username: string | null
  reading: { title: string; cover_url: string | null; current_page: number | null; page_count: number | null }[]
  shares: Record<string, boolean>
}

export default function Friends() {
  const [list, setList] = useState<Friend[] | null>(null)
  const [who, setWho] = useState('')
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('my_friends')
    if (error) setMsg(error.message); else setList(data as Friend[])
  }, [])
  useEffect(() => { load() }, [load])

  async function request() {
    const { data, error } = await supabase.rpc('friend_request', { p_username: who })
    setMsg(error ? error.message : String(data))
    if (!error) { setWho(''); load() }
  }
  async function respond(f: Friend, accept: boolean) {
    await supabase.rpc('friend_respond', { p_id: f.id, p_accept: accept }); load()
  }
  async function remove(f: Friend) {
    const who = f.name || f.username
    if (!confirm(f.status === 'accepted'
      ? (getLang() === 'en' ? `Remove ${who} from your friends? You won't see each other's shares anymore.` : `Törlöd ${who} barátságát? Többé nem látjátok egymás megosztásait.`)
      : t('Visszavonod a jelölést?'))) return
    await supabase.rpc('friend_remove', { p_id: f.id }); load()
  }

  const friends = list?.filter(f => f.status === 'accepted') ?? []
  const incoming = list?.filter(f => f.status === 'pending' && f.incoming) ?? []
  const outgoing = list?.filter(f => f.status === 'pending' && !f.incoming) ?? []
  const label = (f: Friend) => f.name || f.username || 'ismeretlen'

  return (
    <div className="friends">
      <div className="stats-head">
        <h1 className="stats-title">Barátaim 💗</h1>
        <Link className="wrapped-link" to="/kozos-olvasas">👯 Közös olvasás</Link>
      </div>
      <p className="muted">A barátaid azt látják, amit a <Link to="/beallitasok">Beállításokban</Link> megosztasz velük.
        Egy-egy könyvet a polcon el is rejthetsz előlük.</p>

      <section className="jcard">
        <h2 className="tape">Barát jelölése</h2>
        <div className="row">
          <input placeholder="felhasználónév vagy e-mail-cím" value={who} onKeyDown={e => e.key === 'Enter' && who.length >= 3 && request()}
            onChange={e => setWho(memberInput(e.target.value))} />
          <button className="primary" disabled={who.length < 3} onClick={request}>Jelölés</button>
        </div>
        {msg && <p className="msg">{msg}</p>}
      </section>

      {incoming.length > 0 && (
        <section className="jcard">
          <h2 className="tape tape--rose">Jelöltek</h2>
          <ul className="friend-list">
            {incoming.map(f => (
              <li key={f.id}><span className="avatar">{label(f)[0]?.toUpperCase()}</span><b>{label(f)}</b>
                <span className="row"><button className="primary" onClick={() => respond(f, true)}>Elfogadom</button>
                  <button onClick={() => respond(f, false)}>Elutasítom</button></span></li>
            ))}
          </ul>
        </section>
      )}

      <section className="jcard">
        <h2 className="tape tape--sage">Barátok</h2>
        {!list ? <p className="muted">Betöltés…</p> : friends.length === 0
          ? <p className="muted">Még nincs barátod itt. Jelölj valakit a felhasználóneve alapján!</p>
          : <ul className="friend-list">
              {friends.map(f => (
                <li key={f.id}>
                  <span className="avatar">{label(f)[0]?.toUpperCase()}</span>
                  <div className="friend-main">
                    <b>{label(f)}</b>
                    {f.reading.length > 0
                      ? f.reading.slice(0, 2).map((r, i) => {
                          const pct = percent(r.current_page, r.page_count)
                          return <small key={i}>📖 most olvassa: <i>{r.title}</i>{pct != null ? ` · ${pct}%` : ''}</small>
                        })
                      : <small>most épp nem olvas (vagy nem osztja meg)</small>}
                  </div>
                  <span className="row">
                    {f.shares?.shelf !== false && f.username && <Link className="pill" to={`/barat/${f.username}`}>Polca →</Link>}
                    <button className="link" onClick={() => remove(f)}>törlés</button>
                  </span>
                </li>
              ))}
            </ul>}
      </section>

      {outgoing.length > 0 && (
        <section className="jcard">
          <h2 className="tape">Elküldött jelölések</h2>
          <ul className="friend-list">
            {outgoing.map(f => (
              <li key={f.id}><span className="avatar">{label(f)[0]?.toUpperCase()}</span><b>{label(f)}</b>
                <span className="row"><small className="muted">válaszra vár…</small><button className="link" onClick={() => remove(f)}>visszavonás</button></span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
