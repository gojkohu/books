import { useState } from 'react'
import { supabase } from '../lib/supabase'
import LangSwitch from '../components/LangSwitch'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [msg, setMsg] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setMsg('')
    const { error } = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
    if (error) setMsg(error.message)
    else if (mode === 'up') setMsg('Küldtünk egy megerősítő e-mailt, kattints a linkre!')
  }

  return (
    <form className="card login" onSubmit={submit}>
      <div className="login-lang"><LangSwitch /></div>
      <h1>📚 Könyvespolc</h1>
      <input type="email" placeholder="E-mail" value={email} onChange={e => setEmail(e.target.value)} required />
      <input type="password" placeholder="Jelszó (min. 8 karakter)" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required />
      <button className="primary">{mode === 'in' ? 'Belépés' : 'Regisztráció'}</button>
      <button type="button" className="link" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
        {mode === 'in' ? 'Még nincs fiókom' : 'Már van fiókom'}
      </button>
      {msg && <p className="msg">{msg}</p>}
    </form>
  )
}
