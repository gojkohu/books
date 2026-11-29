import { useState, type CSSProperties } from 'react'
import type { Status, UserBook } from '../lib/supabase'

export const SHELVES: { status: Status; title: string }[] = [
  { status: 'read', title: 'Elolvasott könyvek' },
  { status: 'reading', title: 'Épp olvasom' },
  { status: 'want', title: 'Olvasandó' },
]

// apró díszek a polcok végére – a hangulat kedvéért
const DECOR = ['🪴', '☕', '🕯️']

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100003
  return h
}

// Borító nélküli könyv: vászonkötésű gerinc, címtől függő mérettel és a paletta
// (bordó – rózsás – bézs) árnyalataiból választott színnel
function spineStyle(title: string): CSSProperties {
  const h = hash(title)
  const hue = (335 + (h % 60)) % 360 // 335° bordó … 35° bézs
  const light = 34 + ((h >> 3) % 30) // mély bordótól a halvány bézsig
  return {
    backgroundColor: `hsl(${hue} ${light > 52 ? 24 : 42}% ${light}%)`,
    width: 34 + (h % 13),
    height: 132 + (h % 24),
  }
}

export default function ShelfBoard({ items, onOpen }: { items: UserBook[]; onOpen: (b: UserBook) => void }) {
  const [broken, setBroken] = useState<Record<string, boolean>>({})
  return (
    <div className="bookcase">
      {SHELVES.map((s, idx) => {
        const list = items.filter(i => i.status === s.status)
        return (
          <section key={s.status} className="compartment" aria-label={s.title}>
            <div className="shelf">
              {list.length === 0 && <em className="empty">még üres ez a polc…</em>}
              {list.map(i => {
                const cover = i.book.cover_url && !broken[i.book.id]
                // néhány könyv kicsit megdől, mintha kézzel tették volna vissza
                const lean = hash(i.id) % 7 === 0
                return (
                  <button key={i.id} className={`book${cover ? ' book--cover' : ''}${lean ? ' book--lean' : ''}`}
                    onClick={() => onOpen(i)} title={`${i.book.title}${i.book.authors[0] ? ' – ' + i.book.authors[0] : ''}`}>
                    {cover
                      ? <img src={i.book.cover_url!} alt={i.book.title} loading="lazy"
                          onError={() => setBroken(b => ({ ...b, [i.book.id]: true }))} />
                      : <span className="spine" style={spineStyle(i.book.title)}>{i.book.title}</span>}
                  </button>
                )
              })}
              <span className="decor" aria-hidden="true">{DECOR[idx % DECOR.length]}</span>
            </div>
            <div className="board">
              <span className="plaque">{s.title} · {list.length}</span>
            </div>
          </section>
        )
      })}
    </div>
  )
}
