import { useEffect, useState } from 'react'
import { percent } from '../lib/progress'
import { t } from '../lib/i18n'
import { starText } from './Stars'
import {
  C, H, W, background, canvas, ensureFonts, footer, loadCover, polaroid, progressBar, shareOrDownload, slug, text, toBlob, wrap,
} from '../lib/shareImage'

export type CardBook = {
  title: string
  authors: string[]
  cover_url: string | null
  status: string
  current_page?: number | null
  page_count?: number | null
  rating?: number | null
  quote?: string
}

const SERIF = 'Fraunces, Georgia, serif'
const HAND = 'Caveat, "Segoe Print", cursive'

// „Most olvasom” / „Kiolvastam” sztorikártya rajzolása; a tartalom függőlegesen középre kerül
async function draw(b: CardBook) {
  await ensureFonts()
  const cover = await loadCover(b.cover_url)
  const { c, g } = canvas()
  background(g)
  const kicker = t(b.status === 'reading' ? 'most olvasom…' : b.status === 'read' ? 'kiolvastam ✓' : 'a TBR-listámon 📌')
  const pct = percent(b.current_page, b.page_count)
  const showProgress = b.status === 'reading' && (pct != null || !!b.current_page)
  const cap = b.rating ? starText(Number(b.rating)) : undefined
  const pw = 540, polH = pw * 1.5 + 26 + (cap ? 110 : 26)
  g.font = `600 70px ${SERIF}`
  const titleLines = wrap(g, b.title, W - 160, 2)
  g.font = `italic 500 46px ${SERIF}`
  const quoteLines = b.quote?.trim() ? wrap(g, `„${b.quote.trim()}”`, W - 220, 3) : []
  // magasságok összeadása a középre igazításhoz
  const hKicker = 130, hPol = polH + 90, hTitle = titleLines.length * 82 + (b.authors[0] ? 70 : 0)
  const hProg = showProgress ? 150 : 0, hQuote = quoteLines.length ? 40 + quoteLines.length * 60 : 0
  const total = hKicker + hPol + hTitle + hProg + hQuote
  let y = Math.max(60, (H - 170 - total) / 2)

  text(g, kicker, W / 2, y + 90, `500 100px ${HAND}`, C.merlot); y += hKicker
  polaroid(g, cover, b.title, W / 2, y + 20, pw, -0.035, cap); y += hPol
  for (const l of titleLines) { text(g, l, W / 2, y + 60, `600 70px ${SERIF}`, C.ink); y += 82 }
  if (b.authors[0]) { text(g, b.authors.slice(0, 2).join(', '), W / 2, y + 50, `500 46px ${SERIF}`, C.plum); y += 70 }
  if (showProgress) {
    y += 30
    progressBar(g, 140, y, W - 280, pct ?? 0)
    const label = t(pct != null ? `${b.current_page} / ${b.page_count} oldal · ${pct}%` : `${b.current_page}. oldal`)
    text(g, label, W / 2, y + 96, `500 42px ${SERIF}`, C.plum)
    y += 120
  }
  if (quoteLines.length) {
    y += 40
    for (const l of quoteLines) { text(g, l, W / 2, y + 40, `italic 500 46px ${SERIF}`, C.merlot); y += 60 }
  }
  footer(g)
  return c
}

export default function ShareCard({ book, onClose }: { book: CardBook; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    let cancelled = false, made: string | null = null
    draw(book).then(toBlob).then(b => {
      if (cancelled) return
      if (!b) { setMsg('A kép nem készült el (a borító nem tölthető be).'); return }
      made = URL.createObjectURL(b); setBlob(b); setUrl(made)
    })
    return () => { cancelled = true; if (made) URL.revokeObjectURL(made) }
  }, [book])

  async function share() {
    if (!blob) return
    const r = await shareOrDownload(blob, `${slug(book.title)}.png`, book.title)
    setMsg(r === 'downloaded' ? '✔ Letöltve – feltöltheted Instagramra vagy TikTokra' : r === 'shared' ? '✔ Megosztva' : '')
  }

  return (
    <div className="modal" onClick={onClose}>
      <div className="card share-card" onClick={e => e.stopPropagation()}>
        <h3>📣 Megosztható kártya</h3>
        <div className="share-preview" style={{ aspectRatio: `${W} / ${H}` }}>
          {url ? <img src={url} alt={`Megosztható kártya: ${book.title}`} /> : <span>{msg || 'Kártya készül…'}</span>}
        </div>
        <div className="row">
          <button className="primary" disabled={!blob} onClick={share}>Megosztás / letöltés</button>
          <button onClick={onClose}>Bezár</button>
        </div>
        {url && msg && <p className="msg">{msg}</p>}
      </div>
    </div>
  )
}
