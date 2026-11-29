import { useEffect, useState } from 'react'
import { LANGS, supabase } from '../lib/supabase'

export default function Settings({ userId }: { userId: string }) {
  const [langs, setLangs] = useState<string[]>([])
  const [isPublic, setPublic] = useState(false)
  const [name, setName] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('*').eq('id', userId).single().then(({ data }) => {
      if (!data) return
      setLangs(data.languages); setPublic(data.shelf_public); setName(data.display_name ?? '')
    })
  }, [userId])

  async function save() {
    await supabase.from('profiles').update({ languages: langs, shelf_public: isPublic, display_name: name }).eq('id', userId)
    setSaved(true); setTimeout(() => setSaved(false), 1500)
  }
  const toggle = (c: string) => setLangs(l => l.includes(c) ? l.filter(x => x !== c) : [...l, c])

  return (
    <div className="card">
      <h2>Beállítások</h2>
      <label>Megjelenített név <input value={name} onChange={e => setName(e.target.value)} /></label>
      <h3>Nyelvek, amelyeken olvasok</h3>
      <div className="chips">
        {Object.entries(LANGS).map(([c, n]) => (
          <label key={c} className={langs.includes(c) ? 'chip on' : 'chip'}>
            <input type="checkbox" checked={langs.includes(c)} onChange={() => toggle(c)} /> {n}
          </label>
        ))}
      </div>
      <label className="check"><input type="checkbox" checked={isPublic} onChange={e => setPublic(e.target.checked)} /> A polcom nyilvános (mások is láthatják)</label>
      <button className="primary" onClick={save}>{saved ? '✔ Mentve' : 'Mentés'}</button>
    </div>
  )
}
