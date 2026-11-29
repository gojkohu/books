import { useState } from 'react'

// Csillagos értékelés fél csillaggal: a csillag bal fele = fél, jobb fele = egész érték.
// Rámutatáskor előnézet; csak olvasható, ha nincs onChange.
export default function Stars({ value, onChange }: { value: number | null; onChange?: (n: number) => void }) {
  const [hover, setHover] = useState<number | null>(null)
  const shown = hover ?? value ?? 0
  return (
    <span className="stars" role={onChange ? 'radiogroup' : 'img'}
      aria-label={value ? `${starText(value)} (${String(value).replace('.', ',')} csillag)` : 'nincs értékelés'}
      onMouseLeave={() => setHover(null)}>
      {[1, 2, 3, 4, 5].map(n => {
        const cls = shown >= n ? 'on' : shown >= n - 0.5 ? 'half' : ''
        return (
          <span key={n} className={`star ${cls}`}>
            <span aria-hidden="true">★</span>
            {onChange && [n - 0.5, n].map(v => (
              <button key={v} type="button" className={v % 1 ? 'star-l' : 'star-r'}
                role="radio" aria-checked={value === v} aria-label={`${String(v).replace('.', ',')} csillag`}
                onMouseEnter={() => setHover(v)} onFocus={() => setHover(v)} onBlur={() => setHover(null)}
                onClick={() => onChange(v)} />
            ))}
          </span>
        )
      })}
    </span>
  )
}

// ★★★½ formátum feliratokhoz
export function starText(n: number) {
  return '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : '')
}
