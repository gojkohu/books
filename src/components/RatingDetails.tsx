import Stars from './Stars'
import { CRITERIA, average, fmt } from '../lib/ratings'

// Szempontonkénti értékelés. Szerkeszthető, ha van onChange; különben csak a kitöltött sorokat mutatja.
export default function RatingDetails({ value, onChange }: {
  value: Record<string, number> | null | undefined
  onChange?: (next: Record<string, number>) => void
}) {
  const r = value ?? {}
  const avg = average(r)
  const rows = onChange ? CRITERIA : CRITERIA.filter(c => r[c.key])
  if (!rows.length) return null

  function set(key: string, n: number) {
    const next = { ...r }
    if (next[key] === n) delete next[key] // ugyanarra a csillagra kattintás törli
    else next[key] = n
    onChange?.(next)
  }

  return (
    <div className="criteria">
      <div className="criteria-head">
        <span>Részletes értékelés</span>
        {avg !== null && <span className="avg">átlag: {fmt(avg)} ★</span>}
      </div>
      {rows.map(c => (
        <div key={c.key} className="criterion">
          <span className="criterion-label">{c.label}<small>{c.hint}</small></span>
          <Stars value={r[c.key] ?? null} onChange={onChange ? n => set(c.key, n) : undefined} />
        </div>
      ))}
    </div>
  )
}
