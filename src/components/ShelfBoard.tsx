import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Status, UserBook } from '../lib/supabase'
import { percent } from '../lib/progress'
import { Candle, SleepingCat, TrailingPlant } from './ShelfDecor'

export const SHELVES: { status: Status; title: string }[] = [
  { status: 'read', title: 'Elolvasott könyvek' },
  { status: 'reading', title: 'Épp olvasom' },
  { status: 'want', title: 'Olvasandó' },
]

// apró díszek a polcok végére – a hangulat kedvéért
const DECOR = [TrailingPlant, Candle, SleepingCat]
// BookTok-hashtag polconként
const TAG: Record<Status, string> = { read: '#kiolvasva', reading: '#currentlyreading', want: '#TBR' }
// jelölőfülek (annotation tabs) pasztell színei
const TABS = ['#cfadab', '#b78989', '#e0cdc9', '#805b5a', '#67232c']

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100003
  return h
}

// Borító nélküli könyv: vászonkötésű gerinc, címtől függő mérettel; színe a Mauve Mood palettából
// (velvet merlot – winter plum – rosewood árnyalatok)
const SPINES = ['#67232c', '#805b5a', '#b78989', '#8c4a52', '#9b6b6a', '#5e3a3c', '#a67c7b']
function spineStyle(title: string): CSSProperties {
  const h = hash(title)
  return {
    backgroundColor: SPINES[h % SPINES.length],
    width: 30 + (h % 10),
    height: 114 + (h % 18),
  }
}

// Ennyi könyv fölött a polc gerincnézetre vált (a borító a könyv ablakában és a naplóban látszik)
const SPINE_FROM = 14
export type ShelfView = 'auto' | 'covers' | 'spines'

export default function ShelfBoard({ items, onOpen, view = 'auto' }: { items: UserBook[]; onOpen: (b: UserBook) => void; view?: ShelfView }) {
  const [broken, setBroken] = useState<Record<string, boolean>>({})
  const [open, setOpen] = useState<Record<string, boolean>>({})
  // melyik polc lóg túl a 3 soron (a böngésző tördeli a könyveket, mi csak megmérjük)
  const ref = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState<Record<string, boolean>>({})
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const next: Record<string, boolean> = {}
      el.querySelectorAll<HTMLElement>('.shelf[data-status]').forEach(sh => {
        next[sh.dataset.status!] = sh.scrollHeight > sh.clientHeight + 4 || sh.classList.contains('shelf--open') && sh.dataset.tall === '1'
      })
      setOver(o => (JSON.stringify(o) === JSON.stringify(next) ? o : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [items])

  const renderBook = (i: UserBook, spines: boolean) => {
    const cover = !spines && i.book.cover_url && !broken[i.book.id]
    // néhány könyv kicsit megdől, mintha kézzel tették volna vissza
    const lean = hash(i.id) % 7 === 0
    // a szeretett könyvekből cetlik lógnak ki, mint a BookTok-polcokon
    const h = hash(i.book.id)
    const tabs = (i.rating ?? 0) >= 4 || i.note ? 2 + (h % 2) : 0
    const pct = i.status === 'reading' ? percent(i.current_page, i.page_count) : null
    return (
      <button key={i.id} className={`book${cover ? ' book--cover' : ''}${lean ? ' book--lean' : ''}`}
        onClick={() => onOpen(i)} title={`${i.book.title}${i.book.authors[0] ? ' – ' + i.book.authors[0] : ''}${pct != null ? ` · ${pct}%` : ''}`}>
        <span className="book-inner">
        {cover
          ? <img src={i.book.cover_url!} alt={i.book.title} loading="lazy"
              onError={() => setBroken(b => ({ ...b, [i.book.id]: true }))} />
          : <span className="spine" style={spineStyle(i.book.title)}>
              <b className="spine-title">{i.book.title}</b>
              {i.book.authors[0] && <small className="spine-author">{i.book.authors[0]}</small>}
            </span>}
        {tabs > 0 && (
          <span className="tabs" aria-hidden="true">
            {Array.from({ length: tabs }, (_, k) => (
              <i key={k} style={{ left: `${14 + k * 24 + ((h >> k) % 10)}%`, background: TABS[(h + k * 2) % TABS.length], height: 12 + ((h >> (k + 2)) % 9) }} />
            ))}
          </span>
        )}
        {i.hidden && <span className="lock" aria-label="csak én látom">🔒</span>}
        {Number(i.rating) === 5 && <span className="sticker" aria-label="kedvenc">kedvenc 💗</span>}
        {pct != null && <span className="book-progress" aria-label={`${pct}%`}><i style={{ width: `${pct}%` }} /><b>{pct}%</b></span>}
        </span>
      </button>
    )
  }

  return (
    <div className="bookcase" ref={ref}>
      <div className="lights" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
      {SHELVES.map((s, idx) => {
        const list = items.filter(i => i.status === s.status)
        const expanded = !!open[s.status]
        const D = DECOR[idx % DECOR.length]
        return (
          <section key={s.status} className="compartment" aria-label={`${s.title} (${list.length})`}>
            <div className={`shelf${expanded ? ' shelf--open' : ''}`} data-status={s.status} data-tall={expanded && over[s.status] ? '1' : '0'}>
              {list.length === 0 && (
                <div className="empty">
                  <span className="ghost" /><span className="ghost" /><span className="ghost ghost--lean" />
                  <em>még üres ez a polc…</em>
                </div>
              )}
              {list.map(b => renderBook(b, view === 'spines' || (view === 'auto' && list.length > SPINE_FROM)))}
            </div>
            <D />
            <div className="board">
              <span className="plaque">{s.title}<small>{list.length}</small></span>
              <span className="hashtag">{TAG[s.status]}</span>
            </div>
            {(over[s.status] || expanded) && (
              <div className="more-row">
                <button className="pill" onClick={() => setOpen(o => ({ ...o, [s.status]: !expanded }))} aria-expanded={expanded}>
                  {expanded ? 'kevesebb ▲' : `mutasd mind a ${list.length} könyvet ▼`}
                </button>
              </div>
            )}
          </section>
        )
      })}
      <div className="plinth" aria-hidden="true" />
    </div>
  )
}
