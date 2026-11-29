import { useState } from 'react'
import { percent, saveProgress } from '../lib/progress'

type Props = {
  id: string
  current: number | null
  total: number | null
  onSaved: (p: { current_page: number; page_count: number | null }) => void
}

// „Hol tartok?” – oldalszám megadása, haladássáv, gyors +10 / +25 gombok
export default function Progress({ id, current, total, onSaved }: Props) {
  const [page, setPage] = useState(current != null ? String(current) : '')
  const [count, setCount] = useState(total != null ? String(total) : '')
  const [msg, setMsg] = useState('')
  const totalN = parseInt(count, 10) || null
  const pageN = page === '' ? null : Math.max(0, parseInt(page, 10) || 0)
  const pct = percent(pageN, totalN)

  async function save(next = pageN) {
    if (next == null) return
    const p = totalN ? Math.min(next, totalN) : next
    setPage(String(p))
    const err = await saveProgress(id, current, p, totalN)
    setMsg(err ? `Hiba: ${err}` : 'mentve ✓')
    if (!err) onSaved({ current_page: p, page_count: totalN })
  }

  return (
    <div className="progress-box">
      <div className="progress-row">
        <span>Hol tartok?</span>
        <input inputMode="numeric" aria-label="Jelenlegi oldal" value={page} placeholder="oldal"
          onChange={e => { setPage(e.target.value.replace(/\D/g, '')); setMsg('') }}
          onKeyDown={e => e.key === 'Enter' && save()} />
        <span>/</span>
        <input inputMode="numeric" aria-label="Összes oldal" value={count} placeholder="össz."
          onChange={e => { setCount(e.target.value.replace(/\D/g, '')); setMsg('') }} />
        <button className="primary" onClick={() => save()} disabled={pageN == null}>Mentés</button>
      </div>
      <div className="progress-bar" role="progressbar" aria-valuenow={pct ?? 0} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${pct ?? 0}%` }} />
      </div>
      <div className="progress-row small">
        <span>{pct != null ? `${pct}%` : totalN ? '' : 'add meg az oldalszámot a százalékhoz'}</span>
        <span className="quick">
          {[10, 25, 50].map(n => (
            <button key={n} type="button" onClick={() => save((pageN ?? 0) + n)}>+{n}</button>
          ))}
        </span>
        {msg && <em>{msg}</em>}
      </div>
    </div>
  )
}
