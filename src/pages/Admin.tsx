import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type U = { id: string; email: string; display_name: string; approved: boolean; created_at: string }

export default function Admin() {
  const [users, setUsers] = useState<U[]>([])
  const [email, setEmail] = useState('')
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_users')
    if (error) setErr(error.message); else setUsers(data as U[])
  }, [])
  useEffect(() => { load() }, [load])

  async function set(addr: string, approved: boolean) {
    setErr('')
    const { error } = await supabase.rpc('admin_set_approval', { p_email: addr, p_approved: approved })
    if (error) setErr(error.message)
    load()
  }

  const pending = users.filter(u => !u.approved)
  const active = users.filter(u => u.approved)
  const row = (u: U) => (
    <li key={u.id}>
      <span>{u.email} <small>({new Date(u.created_at).toLocaleDateString('hu-HU')})</small></span>
      {u.approved
        ? <button className="danger" onClick={() => confirm(`Visszavonod: ${u.email}?`) && set(u.email, false)}>Visszavonás</button>
        : <button className="primary" onClick={() => set(u.email, true)}>Jóváhagyás</button>}
    </li>
  )

  return (
    <>
      <h2>Jóváhagyásra váró ({pending.length})</h2>
      <ul className="users">{pending.length ? pending.map(row) : <em>Nincs.</em>}</ul>

      <h2>E-mail előzetes jóváhagyása</h2>
      <form className="row" onSubmit={e => { e.preventDefault(); if (email) { set(email, true); setEmail('') } }}>
        <input type="email" placeholder="valaki@example.com" value={email} onChange={e => setEmail(e.target.value)} />
        <button className="primary">Jóváhagy</button>
      </form>
      <p className="hint">Ha az e-mail cím később regisztrál, azonnal jóváhagyott lesz.</p>

      <h2>Jóváhagyott felhasználók ({active.length})</h2>
      <ul className="users">{active.map(row)}</ul>
      {err && <p className="msg">{err}</p>}
    </>
  )
}
