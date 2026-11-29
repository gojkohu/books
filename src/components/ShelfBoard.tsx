import { useState } from 'react'
import type { Status, UserBook } from '../lib/supabase'

export const SHELVES: { status: Status; title: string }[] = [
  { status: 'read', title: 'Elolvasott könyvek' },
  { status: 'reading', title: 'Épp olvasom' },
  { status: 'want', title: 'Olvasandó' },
]

function hue(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360
  return h
}

export default function ShelfBoard({ items, onOpen }: { items: UserBook[]; onOpen: (b: UserBook) => void }) {
  const [broken, setBroken] = useState<Record<string, boolean>>({})
  return (
    <>
      {SHELVES.map(s => {
        const list = items.filter(i => i.status === s.status)
        return (
          <section key={s.status}>
            <h2>{s.title} <small>({list.length})</small></h2>
            <div className="shelf">
              {list.length === 0 && <em className="empty">Üres.</em>}
              {list.map(i => (
                <button key={i.id} className="book" onClick={() => onOpen(i)} title={i.book.title}>
                  {i.book.cover_url && !broken[i.book.id]
                    ? <img src={i.book.cover_url} alt={i.book.title} loading="lazy"
                        onError={() => setBroken(b => ({ ...b, [i.book.id]: true }))} />
                    : <span className="spine" style={{ background: `hsl(${hue(i.book.title)} 45% 35%)` }}>{i.book.title}</span>}
                </button>
              ))}
            </div>
          </section>
        )
      })}
    </>
  )
}
