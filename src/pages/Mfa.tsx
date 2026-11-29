import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Mfa({ mode, onDone }: { mode: 'enroll' | 'verify'; onDone: () => void }) {
  const [factorId, setFactorId] = useState('')
  const [qr, setQr] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    ;(async () => {
      const { data: f } = await supabase.auth.mfa.listFactors()
      if (mode === 'verify') {
        const t = f?.totp?.[0]
        if (t) setFactorId(t.id)
        return
      }
      // félbehagyott, meg nem erősített eszközök törlése
      for (const u of (f?.all ?? []).filter(x => x.status === 'unverified')) {
        await supabase.auth.mfa.unenroll({ factorId: u.id })
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp', friendlyName: `Hitelesítő ${Date.now()}`,
      })
      if (error || !data) return setErr(error?.message ?? 'Hiba az eszköz beállításakor')
      setFactorId(data.id)
      setQr(data.totp.qr_code)
      setSecret(data.totp.secret)
    })()
  }, [mode])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() })
    if (error) { setErr('Hibás vagy lejárt kód, próbáld újra.'); setCode('') }
    else onDone()
  }

  return (
    <form className="card login" onSubmit={submit}>
      <h1>🔐 Kétlépcsős azonosítás</h1>
      {mode === 'enroll' ? (
        <>
          <p>1. Telepíts egy hitelesítő appot (Google Authenticator, Authy, 1Password…).</p>
          <p>2. Olvasd be a QR-kódot:</p>
          {qr ? <img src={qr} alt="QR-kód" style={{ width: 200, alignSelf: 'center' }} /> : <p>Betöltés…</p>}
          <details><summary>Nem tudom beolvasni</summary><code style={{ wordBreak: 'break-all' }}>{secret}</code></details>
          <p>3. Írd be az appban látható 6 jegyű kódot:</p>
        </>
      ) : (
        <p>Írd be a hitelesítő appban látható 6 jegyű kódot.</p>
      )}
      <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456"
        value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} required />
      <button className="primary" disabled={!factorId || code.length !== 6}>Megerősítés</button>
      <button type="button" className="link" onClick={() => supabase.auth.signOut()}>Kilépés</button>
      {err && <p className="msg">{err}</p>}
    </form>
  )
}
