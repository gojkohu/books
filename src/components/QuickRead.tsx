import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, type UserBook } from '../lib/supabase'
import { percent, saveProgress, today } from '../lib/progress'
import PhotoPages from './PhotoPages'

// „Ma olvastam” – a folyamatban lévő könyvek egy érintéses haladás-gombokkal a polc fölött
export default function QuickRead({ items, userId, onChanged, onShare }: {
  items: UserBook[]
  userId: string
  onChanged: (id: string, patch: Partial<UserBook>) => void
  onShare: (b: UserBook) => void
}) {
  const reading = items.filter(i => i.status === 'reading')
  const [todayPages, setTodayPages] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [edit, setEdit] = useState<Record<string, string>>({})
  const [photo, setPhoto] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('reading_log').select('pages_read').eq('user_id', userId).eq('logged_on', today())
      .then(({ data }) => setTodayPages((data ?? []).reduce((a, r) => a + Math.max(0, r.pages_read), 0)))
  }, [userId])

  if (!items.length) return null
  if (!reading.length) return (
    <section className="quick-read quick-read--empty" aria-label="Ma olvastam">
      <div className="quick-head"><h2>Ma olvastam <span>📖</span></h2></div>
      <p className="muted">Itt tudod jelölni a haladásodat. Kattints a polcon egy könyvre, és nyomd meg a
        „📖 Elkezdtem olvasni” gombot – utána itt egy érintéssel rögzítheted, hány oldalt olvastál.</p>
    </section>
  )

  async function go(b: UserBook, page: number) {
    const total = b.page_count ?? null
    const p = Math.max(0, total ? Math.min(page, total) : page)
    if (p === (b.current_page ?? 0)) return
    setBusy(b.id)
    const err = await saveProgress(b.id, b.current_page, p, total)
    setBusy(null)
    if (err) return
    setTodayPages(t => t + Math.max(0, p - (b.current_page ?? 0)))
    onChanged(b.id, { current_page: p })
    setEdit(e => { const n = { ...e }; delete n[b.id]; return n })
  }

  return (
    <section className="quick-read" aria-label="Ma olvastam">
      <div className="quick-head">
        <h2>Ma olvastam <span>📖</span></h2>
        <span className="today">{todayPages ? `ma eddig ${todayPages} oldal ✨` : 'ma még nem jelöltél haladást'}</span>
      </div>
      <ul>
        {reading.map(b => {
          const pct = percent(b.current_page, b.page_count)
          const val = edit[b.id] ?? String(b.current_page ?? '')
          return (
            <li key={b.id} className={busy === b.id ? 'busy' : ''}>
              <Link to={`/konyv/${b.id}`} className="qr-cover" aria-label={`${b.book.title} olvasónaplója`}>
                {b.book.cover_url ? <img src={b.book.cover_url} alt="" /> : <span>📖</span>}
              </Link>
              <div className="qr-body">
                <strong>{b.book.title}</strong>
                <div className="progress-bar"><i style={{ width: `${pct ?? 0}%` }} /></div>
                <div className="qr-row">
                  <label className="qr-page">
                    <input inputMode="numeric" aria-label="Hányadik oldalon tartasz" value={val} placeholder="oldal"
                      onChange={e => setEdit(x => ({ ...x, [b.id]: e.target.value.replace(/\D/g, '') }))}
                      onKeyDown={e => e.key === 'Enter' && val && go(b, parseInt(val, 10))}
                      onBlur={() => val && val !== String(b.current_page ?? '') && go(b, parseInt(val, 10))} />
                    <span>{b.page_count ? `/ ${b.page_count}` : '. oldal'}{pct != null ? ` · ${pct}%` : ''}</span>
                  </label>
                  <span className="quick">
                    {[10, 25, 50].map(n => (
                      <button key={n} type="button" disabled={busy === b.id} onClick={() => go(b, (b.current_page ?? 0) + n)}>+{n}</button>
                    ))}
                    <button type="button" title="Oldalszám fotóról" aria-label="Oldalszám fotóról" aria-expanded={photo === b.id}
                      className={photo === b.id ? 'on' : ''} onClick={() => setPhoto(photo === b.id ? null : b.id)}>📷</button>
                    <button type="button" title="Megosztás a közösséggel (Instagram, TikTok)" aria-label="Megosztás a közösséggel" onClick={() => onShare(b)}>📣</button>
                  </span>
                </div>
                {photo === b.id && (
                  <PhotoPages b={b} onClose={() => setPhoto(null)}
                    onSaved={p => { setTodayPages(t => t + Math.max(0, p.current_page - (b.current_page ?? 0))); onChanged(b.id, p) }} />
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
