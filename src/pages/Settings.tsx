import { useEffect, useState } from 'react'
import { LANGS, supabase } from '../lib/supabase'

const SHARE_OPTS = [
  { key: 'shelf', label: '📚 A polcom', hint: 'milyen könyveim vannak és melyik polcon', def: true },
  { key: 'progress', label: '📖 Haladás', hint: 'mit olvasok most és hol tartok', def: true },
  { key: 'ratings', label: '⭐ Értékelések', hint: 'csillagok és részletes szempontok', def: true },
  { key: 'notes', label: '📝 Rövid jegyzetek', hint: 'a könyvhöz írt saját leírásom', def: false },
  { key: 'journal', label: '📓 Olvasónapló', hint: 'érzések, idézet, hangulat-címkék, összefoglaló', def: false },
  { key: 'stats', label: '📊 Befejezési dátumok', hint: 'mikor olvastam ki a könyveket', def: false },
]
const SHARE_DEFAULTS = Object.fromEntries(SHARE_OPTS.map(o => [o.key, o.def]))

export default function Settings({ userId }: { userId: string }) {
  const [langs, setLangs] = useState<string[]>([])
  const [isPublic, setPublic] = useState(false)
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [saved, setSaved] = useState(false)
  const [err, setErr] = useState('')
  const [share, setShare] = useState<Record<string, boolean>>({})

  useEffect(() => {
    supabase.from('profiles').select('*').eq('id', userId).single().then(({ data }) => {
      if (!data) return
      setLangs(data.languages); setPublic(data.shelf_public)
      setName(data.display_name ?? ''); setUsername(data.username ?? '')
      setShare(data.share_settings ?? {})
    })
  }, [userId])

  async function save() {
    setErr('')
    const { error } = await supabase.from('profiles').update({
      languages: langs, shelf_public: isPublic, display_name: name, username: username || null, share_settings: share,
    }).eq('id', userId)
    if (error) {
      setErr(error.code === '23505' ? 'Ez a felhasználónév már foglalt.'
        : error.code === '23514' ? 'A felhasználónév 3–24 karakter lehet, csak a–z, 0–9 és _.'
        : error.message)
      return
    }
    setSaved(true); setTimeout(() => setSaved(false), 1500)
  }
  const toggle = (c: string) => setLangs(l => l.includes(c) ? l.filter(x => x !== c) : [...l, c])
  const link = `${location.origin}/u/${username}`

  return (
    <div className="card">
      <h2>Beállítások</h2>
      <label>Megjelenített név <input value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Felhasználónév (ezzel találnak meg mások)
        <input value={username} placeholder="pl. kovacs_anna" maxLength={24}
          onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} />
      </label>
      <h3>Nyelvek, amelyeken olvasok</h3>
      <div className="chips">
        {Object.entries(LANGS).map(([c, n]) => (
          <label key={c} className={langs.includes(c) ? 'chip on' : 'chip'}>
            <input type="checkbox" checked={langs.includes(c)} onChange={() => toggle(c)} /> {n}
          </label>
        ))}
      </div>
      <label className="check">
        <input type="checkbox" checked={isPublic} onChange={e => setPublic(e.target.checked)} />
        A polcom látható a jóváhagyott tagoknak
      </label>
      {isPublic && username && <p className="hint">Megosztható link (belépés szükséges): <code>{link}</code></p>}
      {isPublic && !username && <p className="hint">A megosztáshoz adj meg felhasználónevet.</p>}
      <h3>Mit látnak a barátaim?</h3>
      <p className="hint">Csak a visszaigazolt barátaid látják, és csak azt, amit itt bekapcsolsz. Egy-egy könyvet a polcon „🔒 Csak én látom” jelöléssel el is rejthetsz.</p>
      <div className="share-opts">
        {SHARE_OPTS.map(o => (
          <label key={o.key} className="check">
            <input type="checkbox" checked={share[o.key] ?? o.def} disabled={o.key !== 'shelf' && share.shelf === false}
              onChange={e => setShare(s => ({ ...SHARE_DEFAULTS, ...s, [o.key]: e.target.checked }))} />
            <span><b>{o.label}</b><small>{o.hint}</small></span>
          </label>
        ))}
      </div>
      <button className="primary" onClick={save}>{saved ? '✔ Mentve' : 'Mentés'}</button>
      {err && <p className="msg">{err}</p>}
    </div>
  )
}
