import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, Navigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import Login from './pages/Login'
import Shelf from './pages/Shelf'
import Search from './pages/Search'
import Settings from './pages/Settings'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return <p className="center">Betöltés…</p>
  if (!session) return <Login />

  return (
    <>
      <header className="top">
        <strong>📚 Könyvespolc</strong>
        <nav>
          <NavLink to="/">Polcom</NavLink>
          <NavLink to="/kereses">Keresés</NavLink>
          <NavLink to="/beallitasok">Beállítások</NavLink>
          <button onClick={() => supabase.auth.signOut()}>Kilépés</button>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Shelf userId={session.user.id} />} />
          <Route path="/kereses" element={<Search userId={session.user.id} />} />
          <Route path="/beallitasok" element={<Settings userId={session.user.id} />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  )
}
