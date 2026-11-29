import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Mfa({ mode, onDone }: { mode: 'enroll' | 'verify'; onDone: () => void }) {
  const [factorId, setFactorId] = useState('')
  const [qr, setQr] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [uri, setUri] = useState('')
  const [copied, setCopied] = useState(false)
  // telefonon (érintőképernyő) az app-link az elsődleges, gépen a QR-kód
  const phone = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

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
      // saját, barátságos névvel jelenjen meg a hitelesítő appban (ugyanaz a kulcs, alapértelmezett TOTP-beállítások)
      const { data: u } = await supabase.auth.getUser()
      const label = encodeURIComponent(`Könyvespolc:${u.user?.email ?? 'fiók'}`)
      setUri(`otpauth://totp/${label}?secret=${data.totp.secret}&issuer=${encodeURIComponent('Könyvespolc')}&algorithm=SHA1&digits=6&period=30`)
    })()
  }, [mode])

  async function copyKey() {
    try { await navigator.clipboard.writeText(secret); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* marad a kézi másolás */ }
  }
  async function pasteCode() {
    try {
      const v = (await navigator.clipboard.readText()).replace(/[^0-9]/g, '').slice(0, 6)
      if (v) setCode(v)
    } catch { /* a böngésző nem engedte – be lehet írni kézzel */ }
  }
  const grouped = secret.replace(/(.{4})/g, '$1 ').trim()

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
          <p>1. Telepíts egy hitelesítő appot (Google Authenticator, Microsoft Authenticator, Authy, 1Password…).</p>
          {phone ? (
            <>
              <p>2. Add hozzá a fiókot az appodhoz egy érintéssel:</p>
              <a className={`app-link${uri ? '' : ' disabled'}`} href={uri || undefined}>📲 Megnyitás a hitelesítő appban</a>
              <details className="mfa-alt">
                <summary>Nem nyílt meg az app?</summary>
                <p className="hint">Az appban válaszd a „Kulcs megadása” / „Enter a setup key” lehetőséget, és illeszd be ezt a kulcsot (fióknév: Könyvespolc):</p>
                <code className="mfa-key" data-no-translate>{grouped}</code>
                <button type="button" onClick={copyKey}>{copied ? '✔ Kimásolva' : '📋 Kulcs másolása'}</button>
                {qr && <><p className="hint">Vagy olvasd be egy másik eszközzel ezt a QR-kódot:</p><img src={qr} alt="QR-kód" className="mfa-qr" /></>}
              </details>
            </>
          ) : (
            <>
              <p>2. Olvasd be a QR-kódot a telefonod hitelesítő appjával:</p>
              {qr ? <img src={qr} alt="QR-kód" className="mfa-qr" /> : <p>Betöltés…</p>}
              <details className="mfa-alt">
                <summary>Nem tudom beolvasni</summary>
                <p className="hint">Az appban válaszd a „Kulcs megadása” lehetőséget, és írd be ezt a kulcsot (fióknév: Könyvespolc):</p>
                <code className="mfa-key" data-no-translate>{grouped}</code>
                <button type="button" onClick={copyKey}>{copied ? '✔ Kimásolva' : '📋 Kulcs másolása'}</button>
              </details>
            </>
          )}
          <p>3. Térj vissza ide, és írd be az appban látható 6 jegyű kódot:</p>
        </>
      ) : (
        <p>Írd be a hitelesítő appban látható 6 jegyű kódot.</p>
      )}
      <div className="code-row">
        <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" className="code-input"
          value={code} onChange={e => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} required />
        <button type="button" onClick={pasteCode} title="A vágólapra másolt kód beillesztése">📋 Beillesztés</button>
      </div>
      <button className="primary" disabled={!factorId || code.length !== 6}>Megerősítés</button>
      <button type="button" className="link" onClick={() => supabase.auth.signOut()}>Kilépés</button>
      {err && <p className="msg">{err}</p>}
    </form>
  )
}
