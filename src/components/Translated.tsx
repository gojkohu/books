import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getLang } from '../lib/i18n'

const memo = new Map<string, Promise<string | null>>()

async function fetchTranslation(text: string, to: string): Promise<string | null> {
  const key = `${to}:${text}`
  if (!memo.has(key)) {
    memo.set(key, (async () => {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      if (!token) return null
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
        body: JSON.stringify({ text, to }),
      })
      if (!res.ok) return null
      const j = await res.json()
      return j.same ? null : (j.text as string)
    })().catch(() => null))
  }
  return memo.get(key)!
}

// Tag által írt szöveg (jegyzet, idézet, üzenet) a néző nyelvén, gépi fordítással; az eredeti egy kattintással
export default function Translated({ text, as: Tag = 'span', className }: { text: string | null | undefined; as?: 'span' | 'p' | 'blockquote' | 'div'; className?: string }) {
  const lang = getLang()
  const [tr, setTr] = useState<string | null>(null)
  const [orig, setOrig] = useState(false)
  useEffect(() => {
    setTr(null)
    if (!text?.trim()) return
    let alive = true
    fetchTranslation(text, lang).then(v => { if (alive) setTr(v) })
    return () => { alive = false }
  }, [text, lang])
  if (!text) return null
  const shown = tr && !orig ? tr : text
  return (
    <Tag className={className} data-no-translate>
      {shown}
      {tr && (
        <button type="button" className="tr-toggle" onClick={() => setOrig(o => !o)}>
          {orig ? (lang === 'en' ? 'translate' : 'fordítás') : (lang === 'en' ? 'machine translated · original' : 'gépi fordítás · eredeti')}
        </button>
      )}
    </Tag>
  )
}
