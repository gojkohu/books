import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { percent } from '../lib/progress'
import Translated from '../components/Translated'
import { t } from '../lib/i18n'

type Buddy = {
  id: string; status: 'pending' | 'active'; i_invited: boolean
  partner_name: string | null; partner_username: string | null
  book_id: string; title: string; authors: string[]; cover_url: string | null
  my_page: number | null; my_count: number | null; my_status: string | null
  partner_page: number | null; partner_count: number | null; partner_status: string | null
  notes: number; created_at: string
}
type Note = { id: string; mine: boolean; author: string | null; page: number; body: string | null; hidden: boolean; created_at: string }

function Bar({ who, page, count, status }: { who: string; page: number | null; count: number | null; status: string | null }) {
  const pct = status === 'read' ? 100 : percent(page, count)
  return (
    <div className="buddy-bar">
      <span className="who">{who}</span>
      <div className="progress-bar"><i style={{ width: `${pct ?? 0}%` }} /></div>
      <span className="val">{status === 'read' ? 'kész ✓' : pct != null ? `${pct}%` : page ? `${page}. old.` : '–'}</span>
    </div>
  )
}

function Notes({ b }: { b: Buddy }) {
  const [notes, setNotes] = useState<Note[] | null>(null)
  const [page, setPage] = useState(String(b.my_page ?? ''))
  const [body, setBody] = useState('')
  const [err, setErr] = useState('')
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('buddy_notes_for', { p_id: b.id })
    if (error) setErr(error.message); else setNotes(data as Note[])
  }, [b.id])
  useEffect(() => { load() }, [load])

  async function add() {
    const { error } = await supabase.rpc('buddy_add_note', { p_id: b.id, p_page: parseInt(page, 10) || 0, p_body: body })
    if (error) return setErr(error.message)
    setBody(''); setErr(''); load()
  }

  return (
    <div className="buddy-notes">
      {notes?.length === 0 && <p className="muted">Még nincs jegyzet. Írd le, mit gondolsz az adott oldalnál!</p>}
      <ul>
        {notes?.map(n => (
          <li key={n.id} className={`${n.mine ? 'mine' : ''}${n.hidden ? ' hidden' : ''}`}>
            <span className="page">{n.page}. oldal</span>
            {n.hidden
              ? <em>🔒 {n.author} jegyzete itt – még nem tartasz itt, ezért spoilermentesen rejtve</em>
              : <><b>{n.mine ? 'Te' : n.author}</b><Translated as="p" text={n.body} /></>}
          </li>
        ))}
      </ul>
      {b.status === 'active' && (
        <div className="buddy-add">
          <input inputMode="numeric" aria-label="Oldal" value={page} placeholder="oldal" onChange={e => setPage(e.target.value.replace(/\D/g, ''))} />
          <input placeholder="jegyzet ehhez az oldalhoz…" maxLength={500} value={body} onChange={e => setBody(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && body.trim() && add()} />
          <button className="primary" disabled={!body.trim()} onClick={add}>Küldés</button>
        </div>
      )}
      {err && <p className="msg">{err}</p>}
    </div>
  )
}

export default function Buddies() {
  const [list, setList] = useState<Buddy[] | null>(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('my_buddy_reads')
    if (error) setErr(error.message); else setList(data as Buddy[])
  }, [])
  useEffect(() => { load() }, [load])

  async function respond(b: Buddy, accept: boolean) {
    const { error } = await supabase.rpc('buddy_respond', { p_id: b.id, p_accept: accept })
    if (error) setErr(error.message); else load()
  }
  async function leave(b: Buddy) {
    if (!confirm(t(b.status === 'pending' ? 'Visszavonod a meghívást?' : 'Kilépsz ebből a közös olvasásból? A közös jegyzetek is törlődnek.'))) return
    const { error } = await supabase.rpc('buddy_leave', { p_id: b.id })
    if (error) setErr(error.message); else load()
  }

  if (!list) return <p className="center">{err || 'Betöltés…'}</p>
  const invites = list.filter(b => b.status === 'pending' && !b.i_invited)
  const rest = list.filter(b => !(b.status === 'pending' && !b.i_invited))

  return (
    <div className="buddies">
      <h1 className="stats-title">Közös olvasás 👯</h1>
      <p className="muted">Olvass együtt egy barátoddal: látjátok egymás haladását, és oldalhoz kötött jegyzeteket írhattok –
        a másik jegyzete csak akkor jelenik meg, ha te is odaértél. Meghívni a polcon egy könyvre kattintva tudsz.</p>
      {err && <p className="msg">{err}</p>}

      {invites.map(b => (
        <section key={b.id} className="jcard buddy invite">
          <h2 className="tape tape--rose">Meghívás</h2>
          <div className="buddy-book">
            {b.cover_url ? <img src={b.cover_url} alt="" /> : <span className="noimg">📖</span>}
            <div>
              <p><b>{b.partner_name || b.partner_username}</b> közös olvasásra hív:</p>
              <strong>{b.title}</strong><small>{b.authors[0]}</small>
              <div className="row">
                <button className="primary" onClick={() => respond(b, true)}>Benne vagyok 💗</button>
                <button onClick={() => respond(b, false)}>Most nem</button>
              </div>
            </div>
          </div>
        </section>
      ))}

      {rest.length === 0 && invites.length === 0 && (
        <section className="jcard"><p className="muted">Még nincs közös olvasásod. <Link to="/">A polcon</Link> kattints egy könyvre, és hívj meg valakit a „👯 Közös olvasás” résznél.</p></section>
      )}

      {rest.map(b => (
        <section key={b.id} className="jcard buddy">
          <div className="buddy-book">
            {b.cover_url ? <img src={b.cover_url} alt="" /> : <span className="noimg">📖</span>}
            <div>
              <strong>{b.title}</strong><small>{b.authors[0]} · {b.partner_name || b.partner_username} és te</small>
              {b.status === 'pending'
                ? <p className="muted">Várunk, hogy {b.partner_name || b.partner_username} elfogadja a meghívást…</p>
                : <>
                    <Bar who="Te" page={b.my_page} count={b.my_count} status={b.my_status} />
                    <Bar who={b.partner_name || b.partner_username || 'Társad'} page={b.partner_page} count={b.partner_count} status={b.partner_status} />
                  </>}
            </div>
          </div>
          <div className="row">
            {b.status === 'active' && (
              <button onClick={() => setOpen(open === b.id ? null : b.id)}>
                💬 Jegyzetek{b.notes ? ` (${b.notes})` : ''}
              </button>
            )}
            <button className="link" onClick={() => leave(b)}>{b.status === 'pending' ? 'meghívás visszavonása' : 'kilépés'}</button>
          </div>
          {open === b.id && <Notes b={b} />}
        </section>
      ))}
    </div>
  )
}
