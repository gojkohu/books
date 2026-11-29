import { useState, type CSSProperties } from 'react'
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
    width: 28 + (h % 10),
    height: 104 + (h % 20),
  }
}

export default function ShelfBoard({ items, onOpen }: { items: UserBook[]; onOpen: (b: UserBook) => void }) {
  const [broken, setBroken] = useState<Record<string, boolean>>({})
  return (
    <div className="bookcase">
      <div className="lights" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
      {SHELVES.map((s, idx) => {
        const list = items.filter(i => i.status === s.status)
        return (
          <section key={s.status} className="compartment" aria-label={s.title}>
            <div className="shelf">
              {list.length === 0 && (
                <div className="empty">
                  <span className="ghost" /><span className="ghost" /><span className="ghost ghost--lean" />
                  <em>még üres ez a polc…</em>
                </div>
              )}
              {list.map(i => {
                const cover = i.book.cover_url && !broken[i.book.id]
                // néhány könyv kicsit megdől, mintha kézzel tették volna vissza
                const lean = hash(i.id) % 7 === 0
                // a szeretett könyvekből cetlik lógnak ki, mint a BookTok-polcokon
                const h = hash(i.book.id)
                const tabs = (i.rating ?? 0) >= 4 || i.note ? 2 + (h % 2) : 0
                const pct = i.status === 'reading' ? percent(i.current_page, i.page_count) : null
                return (
                  <button key={i.id} className={`book${cover ? ' book--cover' : ''}${lean ? ' book--lean' : ''}`}
                    onClick={() => onOpen(i)} title={`${i.book.title}${i.book.authors[0] ? ' – ' + i.book.authors[0] : ''}${pct != null ? ` · ${pct}%` : ''}`}>
                    {cover
                      ? <img src={i.book.cover_url!} alt={i.book.title} loading="lazy"
                          onError={() => setBroken(b => ({ ...b, [i.book.id]: true }))} />
                      : <span className="spine" style={spineStyle(i.book.title)}>{i.book.title}</span>}
                    {tabs > 0 && (
                      <span className="tabs" aria-hidden="true">
                        {Array.from({ length: tabs }, (_, k) => (
                          <i key={k} style={{ left: `${14 + k * 24 + ((h >> k) % 10)}%`, background: TABS[(h + k * 2) % TABS.length], height: 12 + ((h >> (k + 2)) % 9) }} />
                        ))}
                      </span>
                    )}
                    {Number(i.rating) === 5 && <span className="sticker" aria-label="kedvenc">kedvenc 💗</span>}
                    {pct != null && <span className="book-progress" aria-label={`${pct}%`}><i style={{ width: `${pct}%` }} /><b>{pct}%</b></span>}
                  </button>
                )
              })}
            </div>
            {(() => { const D = DECOR[idx % DECOR.length]; return <D /> })()}
            <div className="board">
              <span className="plaque">{s.title}<small>{list.length}</small></span>
              <span className="hashtag">{TAG[s.status]}</span>
            </div>
          </section>
        )
      })}
      <div className="plinth" aria-hidden="true" />
    </div>
  )
}
