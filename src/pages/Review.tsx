import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, type Book, type Status } from '../lib/supabase'
import Stars, { starText } from '../components/Stars'
import RatingDetails from '../components/RatingDetails'
import { SHELVES } from '../components/ShelfBoard'
import Progress from '../components/Progress'
import { statusPatch } from '../lib/progress'
import { ANSWERS, ARC, FEELINGS, MOODS, moodLabel, type Character, type Review as ReviewData } from '../lib/review'

type Row = {
  id: string
  status: Status
  rating: number | null
  ratings: Record<string, number>
  review: ReviewData
  note: string | null
  started_at: string | null
  finished_at: string | null
  page_count: number | null
  current_page: number | null
  book: Book
}
type Patch = Partial<Omit<Row, 'id' | 'book'>>

// Olvasónapló: a könyv minden szempontú értékelése egy oldalon, automatikus mentéssel.
export default function Review({ userId }: { userId: string }) {
  const { id } = useParams()
  const [row, setRow] = useState<Row | null>(null)
  const [state, setState] = useState<'loading' | 'missing' | 'ok'>('loading')
  const [saved, setSaved] = useState<'idle' | 'pending' | 'saved' | 'error'>('idle')
  const pending = useRef<Patch>({})
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    supabase.from('user_books')
      .select('id,status,rating,ratings,review,note,started_at,finished_at,page_count,current_page,book:books(*)')
      .eq('id', id ?? '').eq('user_id', userId).maybeSingle()
      .then(({ data }) => {
        if (!data) return setState('missing')
        setRow(data as unknown as Row)
        setState('ok')
      })
  }, [id, userId])

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    const patch = pending.current
    if (!Object.keys(patch).length || !id) return
    pending.current = {}
    const { error } = await supabase.from('user_books')
      .update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
    setSaved(error ? 'error' : 'saved')
  }, [id])

  // oldal elhagyásakor a függő módosítás is mentődjön
  useEffect(() => () => { flush() }, [flush])

  function update(patch: Patch, immediate = false) {
    setRow(r => (r ? { ...r, ...patch } : r))
    pending.current = { ...pending.current, ...patch }
    setSaved('pending')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(flush, immediate ? 0 : 700)
  }
  function setReview<K extends keyof ReviewData>(key: K, value: ReviewData[K]) {
    if (!row) return
    update({ review: { ...row.review, [key]: value } })
  }

  if (state === 'loading') return <p className="center">Betöltés…</p>
  if (state === 'missing' || !row) return <p className="center">Ez a könyv nincs a polcodon. <Link to="/">Vissza a polchoz</Link></p>

  const r = row.review ?? {}
  const feelings = new Set(r.feelings ?? [])
  const moods = r.moods ?? []
  const toggleMood = (k: string) => setReview('moods', moods.includes(k) ? moods.filter(x => x !== k) : [...moods, k].slice(0, 12))
  const characters: Character[] = r.characters?.length ? r.characters : [{ name: '', note: '' }]
  const setCharacter = (i: number, c: Partial<Character>) =>
    setReview('characters', characters.map((x, j) => (j === i ? { ...x, ...c } : x)))

  return (
    <div className="journal">
      <div className="journal-bar">
        <Link to="/">← Polcom</Link>
        <span className={`save-state ${saved}`}>
          {saved === 'pending' ? 'mentés…' : saved === 'saved' ? 'mentve ✓' : saved === 'error' ? 'mentési hiba!' : ''}
        </span>
      </div>

      <header className="jcard journal-head">
        <span className="stickers" aria-hidden="true"><i>✨</i><i>📚</i><i>💗</i><i>☕</i></span>
        <figure className="polaroid">
          {row.book.cover_url
            ? <img className="journal-cover" src={row.book.cover_url} alt="" />
            : <div className="journal-cover noimg">📖</div>}
          <figcaption>{row.rating ? starText(row.rating) : row.status === 'reading' ? 'most olvasom…' : row.status === 'want' ? 'TBR 📌' : 'kiolvastam ✓'}</figcaption>
          {Number(row.rating) === 5 && <span className="stamp">kedvenc</span>}
        </figure>
        <div className="journal-meta">
          <p className="journal-kicker">Olvasónaplóm</p>
          <h1><mark>{row.book.title}</mark></h1>
          <p className="journal-author">{row.book.authors.join(', ')}</p>
          <div className="meta-grid">
            <label>Műfaj<input value={r.genre ?? ''} onChange={e => setReview('genre', e.target.value)} placeholder="pl. krimi, fantasy" /></label>
            <label>Oldalszám<input inputMode="numeric" value={row.page_count ?? ''} placeholder="—"
              onChange={e => update({ page_count: Math.min(20000, parseInt(e.target.value, 10) || 0) || null })} /></label>
            <label>Megjelenés<input value={r.published ?? String(row.book.first_publish_year ?? '')} placeholder="pl. 2021"
              maxLength={40} onChange={e => setReview('published', e.target.value)} /></label>
            <label>Polc<select value={row.status} onChange={e => update(statusPatch(row, e.target.value as Status), true)}>
              {SHELVES.map(s => <option key={s.status} value={s.status}>{s.title}</option>)}
            </select></label>
            <label>Elkezdtem<input type="date" value={row.started_at ?? ''} onChange={e => update({ started_at: e.target.value || null }, true)} /></label>
            <label>Befejeztem<input type="date" value={row.finished_at ?? ''} onChange={e => update({ finished_at: e.target.value || null }, true)} /></label>
          </div>
        </div>
      </header>

      {row.status === 'reading' && (
        <section className="jcard journal-progress">
          <h2 className="tape tape--rose">Haladás</h2>
          <Progress key={row.page_count ?? 0} id={row.id} current={row.current_page} total={row.page_count}
            onSaved={p => setRow(x => (x ? { ...x, ...p } : x))} />
        </section>
      )}

      <div className="journal-grid">
        <section className="jcard">
          <h2 className="tape">Értékelés</h2>
          <div className="overall"><span>Összbenyomás</span>
            <Stars value={row.rating} onChange={n => update({ rating: n === row.rating ? null : n }, true)} /></div>
          <RatingDetails value={row.ratings} onChange={v => update({ ratings: v }, true)} />
        </section>

        <section className="jcard jcard--note">
          <h2 className="tape tape--rose">Gondolataim</h2>
          <textarea className="lined" placeholder="néhány szóban, amit éreztem és gondoltam…"
            value={row.note ?? ''} onChange={e => update({ note: e.target.value })} />
        </section>

        <section className="jcard">
          <h2 className="tape tape--sage">Ezt éreztem olvasás közben</h2>
          <div className="feelings">
            {FEELINGS.map(f => (
              <button key={f.key} type="button" className={`feeling${feelings.has(f.key) ? ' on' : ''}`}
                aria-pressed={feelings.has(f.key)}
                onClick={() => {
                  const next = new Set(feelings)
                  if (next.has(f.key)) next.delete(f.key); else next.add(f.key)
                  setReview('feelings', [...next])
                }}>
                <span className="feeling-emoji">{f.emoji}</span>{f.label}
              </button>
            ))}
          </div>
          <input placeholder="más érzés…" value={r.feelings_other ?? ''} onChange={e => setReview('feelings_other', e.target.value)} />
        </section>

        <section className="jcard">
          <h2 className="tape tape--rose">Hangulat-címkék</h2>
          <p className="sub">Milyen könyv ez? A polcon ezek szerint szűrhetsz.</p>
          <div className="pills moods">
            {MOODS.map(m => (
              <button key={m.key} type="button" className={`pill${moods.includes(m.key) ? ' on' : ''}`}
                aria-pressed={moods.includes(m.key)} onClick={() => toggleMood(m.key)}>{m.label}</button>
            ))}
            {moods.filter(k => !MOODS.some(m => m.key === k)).map(k => (
              <button key={k} type="button" className="pill on" aria-pressed="true" onClick={() => toggleMood(k)}>{moodLabel(k)} ✕</button>
            ))}
          </div>
          <input placeholder="saját címke + Enter (pl. vonatos olvasás)" maxLength={30}
            onKeyDown={e => {
              const v = e.currentTarget.value.trim().toLowerCase()
              if (e.key === 'Enter' && v) { if (!moods.includes(v)) toggleMood(v); e.currentTarget.value = '' }
            }} />
        </section>

        <section className="jcard">
          <h2 className="tape">Kedvenc idézetem</h2>
          <div className="quote">
            <textarea placeholder="az a mondat, ami velem maradt…" value={r.quote ?? ''} onChange={e => setReview('quote', e.target.value)} />
          </div>
          <input placeholder="oldal / fejezet (nem kötelező)" value={r.quote_page ?? ''} onChange={e => setReview('quote_page', e.target.value)} />
        </section>

        <section className="jcard span-2">
          <h2 className="tape tape--sage">A történet íve</h2>
          <ol className="arc">
            {ARC.map(a => (
              <li key={a.key}>
                <span className="arc-dot" />
                <strong>{a.label}</strong>
                <textarea placeholder={a.hint} value={r.arc?.[a.key] ?? ''}
                  onChange={e => setReview('arc', { ...r.arc, [a.key]: e.target.value })} />
              </li>
            ))}
          </ol>
        </section>

        <section className="jcard">
          <h2 className="tape tape--rose">Ajánlanám?</h2>
          <div className="pills">
            {ANSWERS.map(a => (
              <button key={a.key} type="button" className={`pill${r.recommend === a.key ? ' on' : ''}`}
                onClick={() => setReview('recommend', r.recommend === a.key ? undefined : a.key)}>{a.label}</button>
            ))}
          </div>
          <input placeholder="kinek ajánlanám? (pl. aki szereti a lassú krimiket)" value={r.recommend_to ?? ''}
            onChange={e => setReview('recommend_to', e.target.value)} />
          <p className="sub">Újraolvasnám?</p>
          <div className="pills">
            {ANSWERS.map(a => (
              <button key={a.key} type="button" className={`pill${r.reread === a.key ? ' on' : ''}`}
                onClick={() => setReview('reread', r.reread === a.key ? undefined : a.key)}>{a.label}</button>
            ))}
          </div>
        </section>

        <section className="jcard jcard--note">
          <h2 className="tape">Röviden</h2>
          <textarea className="lined" placeholder="miről szól, pár mondatban…" value={r.summary ?? ''}
            onChange={e => setReview('summary', e.target.value)} />
        </section>

        <section className="jcard span-2">
          <h2 className="tape tape--sage">Kedvenc szereplőim</h2>
          <div className="characters">
            {characters.map((c, i) => (
              <div key={i} className="character">
                <input placeholder="név" value={c.name} onChange={e => setCharacter(i, { name: e.target.value })} />
                <textarea placeholder="miért szerettem…" value={c.note} onChange={e => setCharacter(i, { note: e.target.value })} />
                {characters.length > 1 && (
                  <button type="button" className="link" onClick={() => setReview('characters', characters.filter((_, j) => j !== i))}>törlés</button>
                )}
              </div>
            ))}
            {characters.length < 6 && (
              <button type="button" className="character add" onClick={() => setReview('characters', [...characters, { name: '', note: '' }])}>
                + szereplő
              </button>
            )}
          </div>
        </section>

        <section className="jcard">
          <h2 className="tape tape--rose">Amit tanultam</h2>
          <textarea className="lined" placeholder="gondolat, tanulság, ami megmarad…" value={r.lessons ?? ''}
            onChange={e => setReview('lessons', e.target.value)} />
        </section>

        <section className="jcard">
          <h2 className="tape">Amit a legjobban szerettem</h2>
          <textarea className="lined" placeholder="jelenet, hangulat, egy pillanat…" value={r.loved ?? ''}
            onChange={e => setReview('loved', e.target.value)} />
          <p className="sub">Ami kevésbé tetszett</p>
          <textarea className="lined short" placeholder="nem kötelező" value={r.disliked ?? ''}
            onChange={e => setReview('disliked', e.target.value)} />
        </section>
      </div>

      <p className="journal-foot">köszönöm a történetet · jöhet a következő könyv 📚 <span>#booktok #olvasónapló</span></p>
    </div>
  )
}
