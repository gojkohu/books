import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, type Book } from '../lib/supabase'
import { FEELINGS, moodLabel, type Review } from '../lib/review'
import { starText } from '../components/Stars'
import { getLang, t } from '../lib/i18n'
import {
  C, H, W, background, canvas, ensureFonts, footer, loadCover, polaroid, roundRect, shareOrDownload, text, toBlob, wrap,
} from '../lib/shareImage'

type Row = {
  id: string; status: string; rating: number | null; review: Review
  page_count: number | null; started_at: string | null; finished_at: string | null; book: Book
}
type Log = { pages_read: number; logged_on: string }

const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december']
const SERIF = 'Fraunces, Georgia, serif'
const HAND = 'Caveat, "Segoe Print", cursive'

function top(list: string[]) {
  const m = new Map<string, number>()
  for (const x of list) if (x) m.set(x, (m.get(x) ?? 0) + 1)
  const best = [...m.entries()].sort((a, b) => b[1] - a[1])[0]
  return best ? { key: best[0], n: best[1] } : null
}

function compute(rows: Row[], logs: Log[], year: number) {
  const y = String(year)
  const read = rows.filter(r => r.status === 'read' && r.finished_at?.startsWith(y))
    .sort((a, b) => (a.finished_at! < b.finished_at! ? -1 : 1))
  const days = (r: Row) => r.started_at && r.finished_at ? Math.round((Date.parse(r.finished_at) - Date.parse(r.started_at)) / 864e5) + 1 : null
  const rated = read.filter(r => r.rating)
  const fav = [...rated].sort((a, b) => Number(b.rating) - Number(a.rating) || (b.finished_at! > a.finished_at! ? 1 : -1))[0] ?? read[read.length - 1]
  const longest = [...read].filter(r => r.page_count).sort((a, b) => b.page_count! - a.page_count!)[0]
  const fastest = [...read].filter(r => days(r) && days(r)! > 0).sort((a, b) => days(a)! - days(b)!)[0]
  const month = top(read.map(r => r.finished_at!.slice(5, 7)))
  const feeling = top(read.flatMap(r => r.review?.feelings ?? []))
  const genre = top(read.flatMap(r => (r.review?.genre ?? '').split(/[,;/]/).map(g => g.trim().toLowerCase())))
  const mood = top(read.flatMap(r => r.review?.moods ?? []))
  const author = top(read.flatMap(r => r.book.authors.slice(0, 1)))
  const yearLogs = logs.filter(l => l.logged_on.startsWith(y) && l.pages_read > 0)
  const logDays = [...new Set(yearLogs.map(l => l.logged_on))].sort()
  let streak = 0, run = 0, prev = 0
  for (const d of logDays) { const t = Date.parse(d); run = t - prev === 864e5 ? run + 1 : 1; prev = t; streak = Math.max(streak, run) }
  const f = feeling ? FEELINGS.find(x => x.key === feeling.key) : null
  return {
    year, read, count: read.length,
    pages: read.reduce((a, r) => a + (r.page_count ?? 0), 0),
    avg: rated.length ? rated.reduce((a, r) => a + Number(r.rating), 0) / rated.length : null,
    fav, longest, fastest, fastestDays: fastest ? days(fastest) : null,
    month: month ? { name: MONTHS[Number(month.key) - 1], n: month.n } : null,
    feeling: f ? `${f.emoji} ${f.label}` : null,
    genre: genre?.key ?? null, mood: mood ? moodLabel(mood.key) : null, author: author?.key ?? null,
    readingDays: logDays.length, streak,
  }
}
type Sum = ReturnType<typeof compute>

async function drawWrapped(s: Sum) {
  await ensureFonts()
  const { c, g } = canvas()
  background(g)
  text(g, `${s.year}`, W / 2, 200, `600 150px ${SERIF}`, C.merlot)
  text(g, t('az olvasós évem 📚'), W / 2, 290, `500 84px ${HAND}`, C.plum)

  const favCover = await loadCover(s.fav?.book.cover_url)
  if (s.fav) {
    polaroid(g, favCover, s.fav.book.title, W / 2, 360, 330, -0.04, s.fav.rating ? starText(Number(s.fav.rating)) : t('kedvencem'))
    text(g, t('az év kedvence'), W / 2, 1010, `500 54px ${HAND}`, C.plum)
    g.font = `600 52px ${SERIF}`
    wrap(g, s.fav.book.title, W - 200, 2).forEach((l, i) => text(g, l, W / 2, 1075 + i * 60, `600 52px ${SERIF}`, C.ink))
  }

  // statisztika-csempék
  const tiles: [string, string][] = [
    [String(s.count), t('kiolvasott könyv')],
    [s.pages.toLocaleString(getLang() === 'en' ? 'en-US' : 'hu-HU'), t('elolvasott oldal')],
    [s.avg ? s.avg.toFixed(1).replace('.', getLang() === 'en' ? '.' : ',') + ' ★' : '–', t('átlagos értékelés')],
    [s.streak ? t(`${s.streak} nap`) : '–', t('leghosszabb sorozat')],
  ]
  const tw = (W - 200) / 2, th = 170
  tiles.forEach(([big, small], i) => {
    const x = 80 + (i % 2) * (tw + 40), y = 1210 + Math.floor(i / 2) * (th + 30)
    g.shadowColor = '#5e3a3c26'; g.shadowBlur = 24; g.shadowOffsetY = 8
    roundRect(g, x, y, tw, th, 28); g.fillStyle = C.paper; g.fill()
    g.shadowColor = 'transparent'
    text(g, big, x + tw / 2, y + 92, `600 68px ${SERIF}`, C.merlot)
    text(g, small, x + tw / 2, y + 140, `500 34px ${SERIF}`, C.plum)
  })
  const lines = [
    s.author && (getLang() === 'en' ? `✍️ favourite author: ${s.author}` : `✍️ kedvenc szerzőm: ${s.author}`),
    s.feeling && (getLang() === 'en' ? `💭 top feeling: ${t(s.feeling.replace(/^\S+ /, ''))}` : `💭 leggyakoribb érzés: ${s.feeling}`),
    s.mood && (getLang() === 'en' ? `🏷️ mood of my year: ${t(s.mood)}` : `🏷️ az évem hangulata: ${s.mood}`),
  ].filter(Boolean) as string[]
  lines.slice(0, 2).forEach((l, i) => {
    g.font = `500 40px ${SERIF}`
    text(g, wrap(g, l, W - 160, 1)[0], W / 2, 1640 + i * 62, `500 40px ${SERIF}`, C.ink)
  })
  footer(g)
  return c
}

export default function Wrapped({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [logs, setLogs] = useState<Log[]>([])
  const [year, setYear] = useState(new Date().getFullYear())
  const [img, setImg] = useState<{ url: string; blob: Blob } | null>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    Promise.all([
      supabase.from('user_books').select('id,status,rating,review,page_count,started_at,finished_at,book:books(*)').eq('user_id', userId),
      supabase.from('reading_log').select('pages_read,logged_on').eq('user_id', userId),
    ]).then(([b, l]) => { setRows((b.data ?? []) as unknown as Row[]); setLogs((l.data ?? []) as Log[]) })
  }, [userId])

  const years = useMemo(() => {
    const ys = new Set([new Date().getFullYear()])
    for (const r of rows ?? []) if (r.finished_at) ys.add(Number(r.finished_at.slice(0, 4)))
    return [...ys].sort((a, b) => b - a)
  }, [rows])
  const s = useMemo(() => (rows ? compute(rows, logs, year) : null), [rows, logs, year])

  useEffect(() => () => { if (img) URL.revokeObjectURL(img.url) }, [img])

  async function make() {
    if (!s) return
    setMsg('Kép készül…')
    const blob = await toBlob(await drawWrapped(s))
    if (!blob) return setMsg('A kép nem készült el.')
    setImg({ url: URL.createObjectURL(blob), blob }); setMsg('')
  }
  async function share() {
    if (!img) return
    const r = await shareOrDownload(img.blob, `olvasos-evem-${year}.png`, `${year} – az olvasós évem`)
    setMsg(r === 'downloaded' ? '✔ Letöltve' : r === 'shared' ? '✔ Megosztva' : '')
  }

  if (!s) return <p className="center">Betöltés…</p>

  return (
    <div className="wrapped">
      <div className="wrapped-head">
        <h1><span>{year}</span> az olvasós évem</h1>
        {years.length > 1 && (
          <select value={year} onChange={e => { setYear(Number(e.target.value)); setImg(null) }} aria-label="Év">
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
      </div>

      {s.count === 0 ? (
        <section className="jcard"><p className="muted">{year}-ben még nincs kiolvasott könyv befejezési dátummal.
          Ha egy könyvnél a „✅ Kiolvastam” gombot nyomod, automatikusan bekerül ide. <Link to="/">Vissza a polchoz</Link></p></section>
      ) : (
        <>
          <div className="slides">
            <section className="slide slide--big"><b>{s.count}</b><span>könyvet olvastál ki</span><small>{s.pages.toLocaleString('hu-HU')} oldal ✨</small></section>
            {s.fav && (
              <section className="slide slide--fav">
                {s.fav.book.cover_url && <img src={s.fav.book.cover_url} alt="" />}
                <div><span>az év kedvence</span><b>{s.fav.book.title}</b>{s.fav.rating && <em>{starText(Number(s.fav.rating))}</em>}</div>
              </section>
            )}
            {s.author && <section className="slide"><span>✍️ kedvenc szerződ</span><b>{s.author}</b></section>}
            {s.month && <section className="slide"><span>📅 a legolvasósabb hónapod</span><b>{s.month.name}</b><small>{s.month.n} könyv</small></section>}
            {s.feeling && <section className="slide"><span>💭 amit a legtöbbször éreztél</span><b>{s.feeling}</b></section>}
            {s.mood && <section className="slide"><span>🏷️ az éved hangulata</span><b>{s.mood}</b></section>}
            {s.genre && <section className="slide"><span>📚 kedvenc műfajod</span><b>{s.genre}</b></section>}
            {s.longest && <section className="slide"><span>🧱 a leghosszabb</span><b>{s.longest.book.title}</b><small>{s.longest.page_count} oldal</small></section>}
            {s.fastest && <section className="slide"><span>⚡ egy szuszra</span><b>{s.fastest.book.title}</b><small>{s.fastestDays} nap alatt</small></section>}
            {s.avg && <section className="slide"><span>⭐ átlagos értékelésed</span><b>{s.avg.toFixed(1).replace('.', ',')}</b></section>}
            {s.readingDays > 0 && <section className="slide"><span>🔥 olvasós napok</span><b>{s.readingDays}</b><small>leghosszabb sorozat: {s.streak} nap</small></section>}
          </div>

          <section className="jcard covers-wall">
            <h2 className="tape">Az évem könyvei</h2>
            <div className="wall">
              {s.read.map(r => r.book.cover_url
                ? <img key={r.id} src={r.book.cover_url} alt={r.book.title} title={r.book.title} loading="lazy" />
                : <span key={r.id} className="wall-noimg" title={r.book.title}>{r.book.title}</span>)}
            </div>
          </section>

          <section className="jcard share-wrapped">
            <h2 className="tape tape--rose">Oszd meg!</h2>
            {!img ? <button className="primary big" onClick={make}>📸 Összegző kép készítése</button> : (
              <>
                <div className="share-preview" style={{ aspectRatio: `${W} / ${H}` }}><img src={img.url} alt={`${year} olvasós összegzés`} /></div>
                <button className="primary big" onClick={share}>Megosztás / letöltés</button>
              </>
            )}
            {msg && <p className="msg">{msg}</p>}
          </section>
        </>
      )}
    </div>
  )
}
