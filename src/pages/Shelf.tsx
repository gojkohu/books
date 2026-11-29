import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { memberInput, supabase, type Status, type UserBook } from '../lib/supabase'
import Stars from '../components/Stars'
import ShelfBoard, { SHELVES, type ShelfView } from '../components/ShelfBoard'
import Progress from '../components/Progress'
import { statusPatch } from '../lib/progress'
import QuickRead from '../components/QuickRead'
import ShareCard, { type CardBook } from '../components/ShareCard'
import { moodLabel } from '../lib/review'

export default function Shelf({ userId }: { userId: string }) {
  const [items, setItems] = useState<UserBook[]>([])
  const [open, setOpen] = useState<UserBook | null>(null)
  const [to, setTo] = useState('')
  const [msg, setMsg] = useState('')
  const [info, setInfo] = useState('')
  const [buddy, setBuddy] = useState('')
  const [buddyInfo, setBuddyInfo] = useState('')
  const [mood, setMood] = useState<string | null>(null)
  const [card, setCard] = useState<CardBook | null>(null)
  const [q, setQ] = useState('')
  // a nézet csak ennek a böngészőnek a kényelmi beállítása
  const [view, setView] = useState<ShelfView>(() => {
    try { return (localStorage.getItem('shelf-view') as ShelfView) || 'auto' } catch { return 'auto' }
  })
  const changeView = (v: ShelfView) => { setView(v); try { localStorage.setItem('shelf-view', v) } catch { /* ok */ } }
  const [sort, setSort] = useState<'recent' | 'title' | 'author' | 'rating'>('recent')

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('user_books')
      .select('id,status,rating,ratings,note,page_count,current_page,started_at,finished_at,hidden,quote:review->>quote,moods:review->moods,book:books(*)')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
    setItems((data ?? []) as unknown as UserBook[])
  }, [userId])
  useEffect(() => { load() }, [load])

  function openBook(b: UserBook) { setOpen(b); setInfo(''); setTo(''); setMsg(''); setBuddy(''); setBuddyInfo('') }
  const shareBook = (b: UserBook) => setCard({
    title: b.book.title, authors: b.book.authors, cover_url: b.book.cover_url, status: b.status,
    current_page: b.current_page, page_count: b.page_count, rating: b.rating, quote: b.quote ?? undefined,
  })

  // a polcon használt hangulat-címkék, gyakoriság szerint
  const moods = useMemo(() => {
    const m = new Map<string, number>()
    for (const i of items) for (const k of i.moods ?? []) m.set(k, (m.get(k) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [items])
  const shown = useMemo(() => {
    const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    const nq = norm(q.trim())
    let list = mood ? items.filter(i => i.moods?.includes(mood)) : items
    if (nq) list = list.filter(i => norm(i.book.title + ' ' + i.book.authors.join(' ')).includes(nq))
    const surname = (i: UserBook) => norm(i.book.authors[0]?.split(' ').slice(-1)[0] ?? '~')
    if (sort === 'title') list = [...list].sort((a, b) => a.book.title.localeCompare(b.book.title, 'hu'))
    if (sort === 'author') list = [...list].sort((a, b) => surname(a).localeCompare(surname(b), 'hu'))
    if (sort === 'rating') list = [...list].sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0))
    return list
  }, [items, mood, q, sort])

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
  async function inviteBuddy(ub: UserBook) {
    const { error } = await supabase.rpc('buddy_invite', { p_username: buddy, p_book_id: ub.book.id })
    setBuddyInfo(error ? error.message : '✔ Meghívó elküldve – a Közös olvasás oldalon követheted')
    if (!error) setBuddy('')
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
      <QuickRead items={items} userId={userId} onShare={shareBook}
        onChanged={(id, p) => setItems(xs => xs.map(x => (x.id === id ? { ...x, ...p } : x)))} />

      {moods.length > 0 && (
        <div className="mood-filter" role="group" aria-label="Szűrés hangulat szerint">
          <button className={`pill${mood ? '' : ' on'}`} onClick={() => setMood(null)}>mind</button>
          {moods.map(([k, n]) => (
            <button key={k} className={`pill${mood === k ? ' on' : ''}`} aria-pressed={mood === k}
              onClick={() => setMood(mood === k ? null : k)}>{moodLabel(k)} <small>{n}</small></button>
          ))}
        </div>
      )}

      {items.length > 8 && (
        <div className="shelf-tools">
          <input type="search" placeholder="🔍 keresés a polcon (cím, szerző)" value={q} onChange={e => setQ(e.target.value)} aria-label="Keresés a polcon" />
          <select value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="Rendezés">
            <option value="recent">legutóbbi elöl</option>
            <option value="title">cím szerint</option>
            <option value="author">szerző szerint</option>
            <option value="rating">értékelés szerint</option>
          </select>
          <select value={view} onChange={e => changeView(e.target.value as ShelfView)} aria-label="Nézet">
            <option value="auto">nézet: automatikus</option>
            <option value="covers">nézet: borítók</option>
            <option value="spines">nézet: gerincek</option>
          </select>
        </div>
      )}
      {q && shown.length === 0 && <p className="muted">Nincs ilyen könyv a polcodon. <a href="/kereses">Keresd meg és vedd fel →</a></p>}
      <ShelfBoard items={shown} onOpen={openBook} view={view} />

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

            <button onClick={() => shareBook(open)}>📸 Megosztható kártya (Instagram, TikTok)</button>
            <label className="check">
              <input type="checkbox" checked={!!open.hidden} onChange={e => save(open, { hidden: e.target.checked })} />
              🔒 Csak én látom (a barátaim és a nyilvános polcom elől is rejtve)
            </label>

            <details>
              <summary>👯 Közös olvasás egy barátommal</summary>
              <div className="stack">
                <p className="hint">Mindketten látjátok egymás haladását, a jegyzetek pedig spoilermentesek: csak akkor látszanak, ha már ott tartasz.</p>
                <input placeholder="Barátod felhasználóneve vagy e-mail-címe" value={buddy}
                  onChange={e => setBuddy(memberInput(e.target.value))} />
                <button className="primary" disabled={buddy.length < 3} onClick={() => inviteBuddy(open)}>Meghívás</button>
                {buddyInfo && <p className="msg">{buddyInfo}</p>}
              </div>
            </details>

            <details>
              <summary>📨 Ajánlom valakinek</summary>
              <div className="stack">
                <input placeholder="Felhasználónév vagy e-mail-cím" value={to}
                  onChange={e => setTo(memberInput(e.target.value))} />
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
      {card && <ShareCard book={card} onClose={() => setCard(null)} />}
    </>
  )
}
