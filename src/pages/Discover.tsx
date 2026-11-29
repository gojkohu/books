import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, type Book } from '../lib/supabase'
import type { OLResult } from '../lib/openlibrary'
import { addToShelf } from '../lib/addBook'
import { bookKey, byAuthor, bySubject, clearBadgeCache, dedupe, newFromFollowed, subjectsOf } from '../lib/recommend'
import Inbox from './Inbox'

type Mine = { status: string; rating: number | null; book: Book }
type Section = { id: string; title: string; hint?: string; items: OLResult[] }

function RecCard({ b, onAdd, onHide, state }: { b: OLResult; onAdd: () => void; onHide: () => void; state?: string }) {
  return (
    <li className="rec">
      {b.cover_url ? <img src={b.cover_url} alt="" loading="lazy" /> : <span className="noimg">📖</span>}
      <div className="rec-body">
        <strong title={b.title}>{b.title}</strong>
        <small>{b.authors[0]}{b.first_publish_year ? ` · ${b.first_publish_year}` : ''}</small>
        <div className="rec-actions">
          {state ? <em>{state}</em> : <>
            <button className="primary" onClick={onAdd}>+ Olvasandó</button>
            <button className="link" onClick={onHide} title="Ne ajánld többet">nem érdekel</button>
          </>}
        </div>
      </div>
    </li>
  )
}

export default function Discover({ userId }: { userId: string }) {
  const [mine, setMine] = useState<Mine[] | null>(null)
  const [langs, setLangs] = useState<string[]>([])
  const [follows, setFollows] = useState<string[]>([])
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [sections, setSections] = useState<Section[]>([])
  const [loading, setLoading] = useState(true)
  const [state, setState] = useState<Record<string, string>>({})
  const [newAuthor, setNewAuthor] = useState('')

  useEffect(() => {
    Promise.all([
      supabase.from('user_books').select('status,rating,book:books(*)').eq('user_id', userId),
      supabase.from('profiles').select('languages').eq('id', userId).single(),
      supabase.from('followed_authors').select('name').eq('user_id', userId).order('created_at'),
      supabase.from('seen_new_books').select('key').eq('user_id', userId).like('key', 'x:%'),
    ]).then(([m, p, f, h]) => {
      setMine((m.data ?? []) as unknown as Mine[])
      setLangs(p.data?.languages ?? [])
      setFollows((f.data ?? []).map(x => x.name))
      setHidden(new Set((h.data ?? []).map(x => x.key.slice(2))))
    })
  }, [userId])

  const owned = useMemo(() => new Set((mine ?? []).map(r => bookKey(r.book.title, r.book.authors[0]))), [mine])

  // kedvenc szerzők: a jól értékelt (vagy legtöbbet olvasott) könyvek szerzői
  const favAuthors = useMemo(() => {
    const score = new Map<string, number>()
    for (const r of mine ?? []) {
      const a = r.book.authors[0]
      if (!a || r.status === 'want') continue
      score.set(a, (score.get(a) ?? 0) + (Number(r.rating ?? 3) >= 4 ? 2 : 1))
    }
    return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a)
  }, [mine])

  const build = useCallback(async (signal: AbortSignal) => {
    if (!mine) return
    setLoading(true)
    const fresh = (list: OLResult[], n: number) =>
      dedupe(list).filter(b => !owned.has(bookKey(b.title, b.authors[0])) && !hidden.has(bookKey(b.title, b.authors[0]))).slice(0, n)
    const push = (s: Section) => setSections(xs => (s.items.length ? [...xs.filter(x => x.id !== s.id), s] : xs))
    setSections([])

    // 1) új könyvek a követett szerzőktől – megnézés után „látott”, így a jelvény eltűnik
    const news = await newFromFollowed(userId, langs, owned, signal)
    if (news.length) {
      push({ id: 'new', title: '🔔 Új könyvek a követett szerzőidtől', hint: 'az elmúlt két évben jelentek meg', items: fresh(news, 12) })
      const unseen = news.filter(n => n.fresh).map(n => ({ user_id: userId, key: n.key }))
      if (unseen.length) await supabase.from('seen_new_books').upsert(unseen, { onConflict: 'user_id,key', ignoreDuplicates: true })
      clearBadgeCache(userId)
    }

    // 2) a kedvenc szerzők további könyvei
    for (const a of favAuthors.slice(0, 4)) {
      if (signal.aborted) return
      push({ id: `a:${a}`, title: `✍️ ${a} további könyvei`, items: fresh(await byAuthor(a, langs, signal), 6) })
    }

    // 3) „mert szeretted…” – a legjobbra értékelt Open Library-könyvek témái alapján
    const loved = (mine ?? []).filter(r => r.book.source === 'openlibrary' && Number(r.rating ?? 0) >= 4)
      .sort((a, b) => Number(b.rating) - Number(a.rating)).slice(0, 2)
    for (const r of loved) {
      if (signal.aborted) return
      const subj = await subjectsOf(r.book.source_id, signal)
      if (!subj.length) continue
      const items = fresh((await Promise.all(subj.slice(0, 2).map(s => bySubject(s, langs, signal)))).flat(), 8)
      push({ id: `s:${r.book.id}`, title: `💡 Mert szeretted: ${r.book.title}`, hint: subj.slice(0, 2).join(' · '), items })
    }

    // 4) a barátok kedvencei (ha megosztják az értékeléseiket)
    const { data: friends } = await supabase.rpc('my_friends')
    const favs: OLResult[] = []
    for (const f of ((friends ?? []) as any[]).filter(f => f.status === 'accepted' && f.shares?.ratings && f.username).slice(0, 6)) {
      const { data } = await supabase.rpc('friend_shelf', { p_username: f.username })
      for (const r of (data ?? []) as any[]) {
        if (Number(r.rating ?? 0) < 4) continue
        const { id: _id, ...book } = r.book
        favs.push(book as OLResult)
      }
    }
    push({ id: 'friends', title: '👯 A barátaid kedvencei', items: fresh(favs, 10) })
    setLoading(false)
  }, [mine, owned, hidden, favAuthors, langs, userId])

  useEffect(() => {
    if (!mine) return
    const ac = new AbortController()
    build(ac.signal).finally(() => setLoading(false))
    return () => ac.abort()
    // csak az első betöltéskor és a követések változásakor épül újra
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, follows.length])

  async function add(b: OLResult) {
    const k = bookKey(b.title, b.authors[0])
    setState(s => ({ ...s, [k]: 'mentés…' }))
    try { await addToShelf(userId, b, 'want'); setState(s => ({ ...s, [k]: '✔ az olvasandó polcodon' })) }
    catch (e) { setState(s => ({ ...s, [k]: (e as Error).message })) }
  }
  async function hide(b: OLResult) {
    const k = bookKey(b.title, b.authors[0])
    setHidden(h => new Set(h).add(k))
    setSections(xs => xs.map(s => ({ ...s, items: s.items.filter(i => bookKey(i.title, i.authors[0]) !== k) })))
    await supabase.from('seen_new_books').upsert({ user_id: userId, key: `x:${k}` }, { onConflict: 'user_id,key', ignoreDuplicates: true })
  }
  async function follow(name: string) {
    const n = name.trim()
    if (n.length < 2 || follows.includes(n)) return
    const { error } = await supabase.from('followed_authors').insert({ name: n })
    if (!error) { setFollows(f => [...f, n]); setNewAuthor(''); clearBadgeCache(userId) }
  }
  async function unfollow(name: string) {
    await supabase.from('followed_authors').delete().eq('user_id', userId).eq('name', name)
    setFollows(f => f.filter(x => x !== name))
  }

  const suggestions = favAuthors.filter(a => !follows.includes(a)).slice(0, 6)

  return (
    <div className="discover">
      <h1 className="stats-title">Neked ajánljuk ✨</h1>
      <p className="muted">Az elolvasott és jól értékelt könyveid, a kedvenc szerzőid és a barátaid kedvencei alapján.</p>

      <section className="jcard">
        <h2 className="tape tape--rose">🔔 Követett szerzők</h2>
        <p className="sub">Ha új könyvük jelenik meg, a menüben az „Ajánlások” mellett jelzést kapsz.</p>
        <div className="pills">
          {follows.map(a => <button key={a} className="pill on" onClick={() => unfollow(a)} title="Követés leállítása">{a} ✕</button>)}
          {follows.length === 0 && <span className="muted">Még nem követsz senkit.</span>}
        </div>
        {suggestions.length > 0 && (
          <div className="pills follow-suggest">
            <span className="muted">Kedvenceid alapján:</span>
            {suggestions.map(a => <button key={a} className="pill" onClick={() => follow(a)}>+ {a}</button>)}
          </div>
        )}
        <div className="row">
          <input placeholder="szerző neve (pl. Szabó Magda)" value={newAuthor} onChange={e => setNewAuthor(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && follow(newAuthor)} />
          <button className="primary" disabled={newAuthor.trim().length < 2} onClick={() => follow(newAuthor)}>Követés</button>
        </div>
      </section>

      {mine && mine.length === 0 && <section className="jcard"><p className="muted">Tegyél fel néhány könyvet a polcodra és értékeld őket – ebből tanul az ajánló.</p></section>}

      {sections.map(s => (
        <section key={s.id} className="jcard">
          <h2 className="tape">{s.title}</h2>
          {s.hint && <p className="sub">{s.hint}</p>}
          <ul className="recs">
            {s.items.map(b => {
              const k = bookKey(b.title, b.authors[0])
              return <RecCard key={k} b={b} state={state[k]} onAdd={() => add(b)} onHide={() => hide(b)} />
            })}
          </ul>
        </section>
      ))}
      {loading && <p className="muted center-text">Ajánlások keresése… 📚</p>}
      {!loading && sections.length === 0 && mine && mine.length > 0 && (
        <section className="jcard"><p className="muted">Most nem találtunk új ajánlást. Értékelj több könyvet, vagy kövess szerzőket!</p></section>
      )}

      <section className="jcard inbox-wrap">
        <h2 className="tape tape--sage">📨 Barátoktól kapott ajánlások</h2>
        <Inbox userId={userId} />
      </section>
    </div>
  )
}
