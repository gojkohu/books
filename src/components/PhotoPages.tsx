import { useState } from 'react'
import { supabase, type UserBook } from '../lib/supabase'
import { saveProgress } from '../lib/progress'

type Detected = { pages: number[]; percent: number | null; total: number | null }

// Fotó kicsinyítése a böngészőben (max. 1280 px, JPEG), hogy gyors és olcsó legyen a felismerés
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.8)
  } finally { URL.revokeObjectURL(url) }
}

async function detect(file: File): Promise<Detected> {
  const image = await shrink(file)
  const { data } = await supabase.auth.getSession()
  const res = await fetch('/api/pagenum', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify({ image }),
  })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(j.error ?? 'Nem sikerült felismerni')
  return { pages: j.pages ?? [], percent: j.percent ?? null, total: j.total ?? null }
}

// a kezdő oldal megmarad, amíg olvasol (csak ebben a böngészőben – kényelmi tárolás)
const startKey = (id: string) => `read-start:${id}`
const loadStart = (id: string) => { try { return localStorage.getItem(startKey(id)) ?? '' } catch { return '' } }
const keepStart = (id: string, v: string) => { try { v ? localStorage.setItem(startKey(id), v) : localStorage.removeItem(startKey(id)) } catch { /* ok */ } }

// „Fotózd le a kezdő és a záró oldalt” – nyomtatott könyvnél az oldalszámból, e-bookon a százalékból
// számolja ki az olvasott oldalakat
export default function PhotoPages({ b, onSaved, onClose }: {
  b: UserBook
  onSaved: (p: { current_page: number; page_count?: number | null }) => void
  onClose: () => void
}) {
  const [start, setStart] = useState(() => loadStart(b.id) || String(b.current_page ?? ''))
  const [end, setEnd] = useState('')
  const [total, setTotal] = useState(b.page_count ? String(b.page_count) : '')
  // e-book: a felismert százalék, amíg nincs meg az oldalszám
  const [pending, setPending] = useState<{ which: 'start' | 'end'; percent: number } | null>(null)
  const [busy, setBusy] = useState<'start' | 'end' | null>(null)
  const [msg, setMsg] = useState('')

  const put = (which: 'start' | 'end', v: string) => {
    if (which === 'start') { setStart(v); keepStart(b.id, v) } else setEnd(v)
  }
  const fromPercent = (pct: number, tot: number) => String(Math.round((pct / 100) * tot))

  async function shot(which: 'start' | 'end', file: File | undefined) {
    if (!file) return
    setBusy(which); setMsg('')
    try {
      const d = await detect(file)
      if (d.total && !total) setTotal(String(d.total))
      const tot = d.total ?? (parseInt(total, 10) || null)
      if (d.pages.length) {
        // két szemközti oldalnál: kezdéskor a kisebb, befejezéskor a nagyobb szám
        put(which, String(which === 'start' ? d.pages[0] : d.pages[d.pages.length - 1]))
        setPending(null)
      } else if (d.percent != null) {
        if (tot) { put(which, fromPercent(d.percent, tot)); setMsg(`📱 ${d.percent}% → ${fromPercent(d.percent, tot)}. oldal`) }
        else { setPending({ which, percent: d.percent }); setMsg(`📱 ${d.percent}% – add meg, hány oldalas a könyv, és átszámolom oldalra.`) }
      } else {
        setMsg('Nem találtam oldalszámot vagy százalékot a képen – írd be kézzel, vagy fotózd közelebbről.')
      }
    } catch (e) {
      setMsg((e as Error).message)
    } finally { setBusy(null) }
  }

  function changeTotal(v: string) {
    setTotal(v)
    const tot = parseInt(v, 10)
    if (pending && tot > 0) { put(pending.which, fromPercent(pending.percent, tot)); setPending(null); setMsg('') }
  }

  const s = parseInt(start, 10), e = parseInt(end, 10)
  const read = Number.isFinite(s) && Number.isFinite(e) ? e - s : null

  async function save() {
    if (!Number.isFinite(e)) return
    const tot = parseInt(total, 10) || b.page_count || null
    const page = tot ? Math.min(e, tot) : e
    // a napló a kezdő oldalhoz képest számol, így a fotós olvasás pontosan kerül a statisztikába
    const err = await saveProgress(b.id, Number.isFinite(s) ? s : b.current_page, page, tot)
    if (err) return setMsg(`Hiba: ${err}`)
    keepStart(b.id, '')
    onSaved({ current_page: page, page_count: tot })
    setMsg(read != null && read > 0 ? `✔ ${read} oldalt olvastál – szép volt! ✨` : '✔ Mentve')
    setEnd('')
    setTimeout(onClose, 1500)
  }

  return (
    <div className="photo-pages">
      <p className="hint">Fotózd le a lap sarkát az oldalszámmal – e-bookon a képernyőt a százalékkal.</p>
      {(['start', 'end'] as const).map(w => (
        <div key={w} className="pp-step">
          <span className="pp-label">{w === 'start' ? '1. Ahol kezded' : '2. Ahol abbahagytad'}</span>
          <label className={`pp-shot${busy === w ? ' busy' : ''}`}>
            <input type="file" accept="image/*" capture="environment" onChange={ev => { shot(w, ev.target.files?.[0]); ev.target.value = '' }} />
            {busy === w ? 'felismerés…' : '📷 Fotó'}
          </label>
          <input inputMode="numeric" aria-label={w === 'start' ? 'Kezdő oldal' : 'Záró oldal'} placeholder="oldal"
            value={w === 'start' ? start : end} onChange={ev => put(w, ev.target.value.replace(/[^0-9]/g, ''))} />
        </div>
      ))}
      {(pending || !b.page_count) && (
        <div className="pp-step">
          <span className="pp-label">A könyv oldalszáma</span>
          <input inputMode="numeric" aria-label="Összes oldal" placeholder="pl. 320" value={total}
            onChange={ev => changeTotal(ev.target.value.replace(/[^0-9]/g, ''))} />
        </div>
      )}
      <div className="pp-foot">
        <span className="pp-result">{read != null ? (read >= 0 ? `${read} oldal` : 'a záró oldal kisebb a kezdőnél') : ''}</span>
        <button className="primary" disabled={!Number.isFinite(e) || (read != null && read < 0)} onClick={save}>Mentés</button>
      </div>
      {msg && <p className="msg">{msg}</p>}
    </div>
  )
}
