import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, type Book, type Status } from '../lib/supabase'
import { percent, today } from '../lib/progress'
import { FEELINGS, type Review } from '../lib/review'
import { starText } from '../components/Stars'

type Row = {
  id: string
  status: Status
  rating: number | null
  review: Review
  page_count: number | null
  current_page: number | null
  started_at: string | null
  finished_at: string | null
  book: Book
}
type Log = { user_book_id: string; pages_read: number; logged_on: string }

const MONTHS = ['jan', 'feb', 'márc', 'ápr', 'máj', 'jún', 'júl', 'aug', 'szept', 'okt', 'nov', 'dec']
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function top<T extends string>(list: T[], n = 5) {
  const m = new Map<T, number>()
  for (const x of list) if (x) m.set(x, (m.get(x) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
}

function Bars({ data, unit }: { data: { label: string; value: number; title?: string }[]; unit: string }) {
  const max = Math.max(1, ...data.map(d => d.value))
  return (
    <div className="bars" role="list">
      {data.map((d, i) => (
        <div key={i} className="bar" role="listitem" title={d.title ?? `${d.label}: ${d.value} ${unit}`}>
          <span className="bar-val">{d.value || ''}</span>
          <i style={{ height: `${(d.value / max) * 100}%` }} />
          <span className="bar-label">{d.label}</span>
        </div>
      ))}
    </div>
  )
}

function Ranked({ items, empty }: { items: [string, number][]; empty: string }) {
  if (!items.length) return <p className="muted">{empty}</p>
  const max = items[0][1]
  return (
    <ul className="ranked">
      {items.map(([k, v]) => (
        <li key={k}><span>{k}</span><i style={{ width: `${(v / max) * 100}%` }} /><b>{v}</b></li>
      ))}
    </ul>
  )
}

export default function Stats({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [logs, setLogs] = useState<Log[]>([])

  useEffect(() => {
    const since = new Date(); since.setDate(since.getDate() - 400)
    Promise.all([
      supabase.from('user_books')
        .select('id,status,rating,review,page_count,current_page,started_at,finished_at,book:books(*)')
        .eq('user_id', userId),
      supabase.from('reading_log').select('user_book_id,pages_read,logged_on')
        .eq('user_id', userId).gte('logged_on', dayKey(since)),
    ]).then(([b, l]) => {
      setRows((b.data ?? []) as unknown as Row[])
      setLogs((l.data ?? []) as Log[])
    })
  }, [userId])

  const s = useMemo(() => {
    if (!rows) return null
    const now = new Date()
    const year = now.getFullYear()
    const read = rows.filter(r => r.status === 'read')
    const reading = rows.filter(r => r.status === 'reading')
    const rated = rows.filter(r => r.rating)

    // napi olvasott oldalak
    const perDay = new Map<string, number>()
    for (const l of logs) if (l.pages_read > 0) perDay.set(l.logged_on, (perDay.get(l.logged_on) ?? 0) + l.pages_read)
    const last30 = Array.from({ length: 30 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - 29 + i)
      const k = dayKey(d)
      return { label: i % 5 === 4 || i === 29 ? `${d.getDate()}.` : '', value: perDay.get(k) ?? 0, title: `${d.getMonth() + 1}. ${d.getDate()}.: ${perDay.get(k) ?? 0} oldal` }
    })
    const pages30 = last30.reduce((a, d) => a + d.value, 0)

    // sorozat: egymást követő napok olvasással (ma vagy tegnap még élő)
    let streak = 0
    const d = new Date()
    if (!perDay.has(today())) d.setDate(d.getDate() - 1)
    while (perDay.has(dayKey(d))) { streak++; d.setDate(d.getDate() - 1) }

    // havonta kiolvasott könyvek, utolsó 12 hónap
    const months = Array.from({ length: 12 }, (_, i) => {
      const m = new Date(year, now.getMonth() - 11 + i, 1)
      const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`
      const n = read.filter(r => r.finished_at?.startsWith(key)).length
      return { label: MONTHS[m.getMonth()], value: n, title: `${m.getFullYear()}. ${MONTHS[m.getMonth()]}: ${n} könyv` }
    })

    // könyvenkénti tempó a becsült befejezéshez
    const perBook = new Map<string, { pages: number; days: Set<string> }>()
    for (const l of logs) {
      if (l.pages_read <= 0) continue
      const x = perBook.get(l.user_book_id) ?? { pages: 0, days: new Set() }
      x.pages += l.pages_read; x.days.add(l.logged_on); perBook.set(l.user_book_id, x)
    }

    const durations = read
      .filter(r => r.started_at && r.finished_at)
      .map(r => (Date.parse(r.finished_at!) - Date.parse(r.started_at!)) / 864e5 + 1)
      .filter(x => x > 0 && x < 3650)

    return {
      total: rows.length,
      read: read.length,
      readThisYear: read.filter(r => r.finished_at?.startsWith(String(year))).length,
      want: rows.filter(r => r.status === 'want').length,
      pagesRead: read.reduce((a, r) => a + (r.page_count ?? 0), 0) + reading.reduce((a, r) => a + (r.current_page ?? 0), 0),
      avg: rated.length ? rated.reduce((a, r) => a + Number(r.rating), 0) / rated.length : null,
      avgDays: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
      streak, pages30, last30, months,
      reading: reading.map(r => {
        const pace = perBook.get(r.id)
        const perActiveDay = pace && pace.days.size ? pace.pages / pace.days.size : null
        const left = r.page_count && r.current_page != null ? r.page_count - r.current_page : null
        return { r, pct: percent(r.current_page, r.page_count), daysLeft: perActiveDay && left != null && left > 0 ? Math.ceil(left / perActiveDay) : null }
      }),
      stars: [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map(n => [starText(n), rated.filter(r => Number(r.rating) === n).length] as [string, number]),
      authors: top(read.flatMap(r => r.book.authors.slice(0, 1))),
      genres: top(rows.flatMap(r => (r.review?.genre ?? '').split(/[,;/]/).map(g => g.trim().toLowerCase()))),
      feelings: top(rows.flatMap(r => r.review?.feelings ?? []))
        .map(([k, v]) => { const f = FEELINGS.find(x => x.key === k); return [f ? `${f.emoji} ${f.label}` : k, v] as [string, number] }),
    }
  }, [rows, logs])

  if (!s) return <p className="center">Betöltés…</p>

  return (
    <div className="stats">
      <div className="stats-head">
        <h1 className="stats-title">Olvasási statisztikám</h1>
        <Link className="wrapped-link" to="/evem">🎁 Az olvasós évem</Link>
      </div>

      <div className="tiles">
        <div className="tile"><b>{s.read}</b><span>kiolvasott könyv</span></div>
        <div className="tile"><b>{s.readThisYear}</b><span>idén kiolvasva</span></div>
        <div className="tile"><b>{s.pagesRead.toLocaleString('hu-HU')}</b><span>elolvasott oldal</span></div>
        <div className="tile"><b>{s.streak}</b><span>{s.streak ? 'napos olvasási sorozat 🔥' : 'napos sorozat – ma olvastál már?'}</span></div>
        <div className="tile"><b>{s.pages30 ? Math.round(s.pages30 / 30) : 0}</b><span>oldal / nap (30 napos átlag)</span></div>
        <div className="tile"><b>{s.avg ? s.avg.toFixed(1).replace('.', ',') : '–'}</b><span>átlagos értékelés ★</span></div>
        <div className="tile"><b>{s.avgDays ?? '–'}</b><span>nap alatt olvasok ki egy könyvet</span></div>
        <div className="tile"><b>{s.want}</b><span>vár még a polcon</span></div>
      </div>

      <section className="jcard">
        <h2 className="tape tape--rose">Most olvasom</h2>
        {s.reading.length === 0
          ? <p className="muted">Most nincs folyamatban könyv. A polcon egy könyvre kattintva jelezheted: „📖 Elkezdtem olvasni”.</p>
          : <ul className="now-reading">
              {s.reading.map(({ r, pct, daysLeft }) => (
                <li key={r.id}>
                  {r.book.cover_url ? <img src={r.book.cover_url} alt="" /> : <span className="noimg">📖</span>}
                  <div>
                    <Link to={`/konyv/${r.id}`}><strong>{r.book.title}</strong></Link>
                    <small>{r.book.authors[0]}</small>
                    <div className="progress-bar"><i style={{ width: `${pct ?? 0}%` }} /></div>
                    <small>
                      {pct != null ? `${r.current_page} / ${r.page_count} oldal · ${pct}%` : r.current_page ? `${r.current_page}. oldal` : 'még nincs haladás megadva'}
                      {daysLeft ? ` · ~${daysLeft} olvasós nap van hátra` : ''}
                    </small>
                  </div>
                </li>
              ))}
            </ul>}
      </section>

      <div className="journal-grid">
        <section className="jcard">
          <h2 className="tape">Olvasott oldalak – utolsó 30 nap</h2>
          {s.pages30 ? <Bars data={s.last30} unit="oldal" />
            : <p className="muted">Ha a könyvnél megadod, hol tartasz, itt látod a napi olvasást.</p>}
        </section>
        <section className="jcard">
          <h2 className="tape tape--sage">Kiolvasott könyvek havonta</h2>
          <Bars data={s.months} unit="könyv" />
        </section>
        <section className="jcard">
          <h2 className="tape tape--rose">Értékeléseim</h2>
          <Ranked items={s.stars.filter(x => x[1])} empty="Még nincs értékelt könyv." />
        </section>
        <section className="jcard">
          <h2 className="tape">Kedvenc szerzőim</h2>
          <Ranked items={s.authors} empty="Még nincs kiolvasott könyv." />
        </section>
        <section className="jcard">
          <h2 className="tape tape--sage">Műfajok</h2>
          <Ranked items={s.genres} empty="Az olvasónaplóban megadott műfajok jelennek meg itt." />
        </section>
        <section className="jcard">
          <h2 className="tape tape--rose">Leggyakoribb érzések</h2>
          <Ranked items={s.feelings} empty="Az olvasónaplóban jelölt érzések jelennek meg itt." />
        </section>
      </div>
    </div>
  )
}
