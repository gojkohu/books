import { useCallback, useEffect, useState } from 'react'
import { NavLink, Route, Routes, Navigate, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import Login from './pages/Login'
import Mfa from './pages/Mfa'
import Pending from './pages/Pending'
import Admin from './pages/Admin'
import Shelf from './pages/Shelf'
import Search from './pages/Search'
import Settings from './pages/Settings'
import UserShelf from './pages/UserShelf'
import Discover from './pages/Discover'
import { newBooksBadge } from './lib/recommend'
import { getLang, setLang } from './lib/i18n'

// HU | EN kapcsoló a fejlécben
function LangSwitch() {
  const l = getLang()
  return (
    <span className="lang-switch" data-no-translate role="group" aria-label="Nyelv / Language">
      <button className={l === 'hu' ? 'on' : ''} aria-pressed={l === 'hu'} onClick={() => l !== 'hu' && setLang('hu')}>HU</button>
      <button className={l === 'en' ? 'on' : ''} aria-pressed={l === 'en'} onClick={() => l !== 'en' && setLang('en')}>EN</button>
    </span>
  )
}
import Review from './pages/Review'
import Stats from './pages/Stats'
import Wrapped from './pages/Wrapped'
import Buddies from './pages/Buddies'
import Friends from './pages/Friends'
import FriendShelf from './pages/FriendShelf'

function InboxLink({ userId }: { userId: string }) {
  const [n, setN] = useState(0)
  const [fresh, setFresh] = useState(0)
  const loc = useLocation()
  useEffect(() => {
    supabase.from('recommendations').select('id', { count: 'exact', head: true })
      .eq('to_user', userId).eq('seen', false).then(({ count }) => setN(count ?? 0))
  }, [userId, loc.pathname])
  // új könyvek a követett szerzőktől (naponta legfeljebb kétszer kérdezzük le)
  useEffect(() => { newBooksBadge(userId).then(setFresh).catch(() => {}) }, [userId, loc.pathname])
  const total = n + (loc.pathname === '/ajanlasok' ? 0 : fresh)
  return <NavLink to="/ajanlasok" title={fresh ? 'Új könyv jelent meg egy követett szerződtől' : undefined}>Ajánlások{total > 0 && <b className="badge">{total}</b>}</NavLink>
}

type Gate = 'loading' | 'enroll' | 'verify' | 'ok'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [gate, setGate] = useState<Gate>('loading')
  const [profile, setProfile] = useState<{ approved: boolean; is_admin: boolean } | null>(null)
  const [diag, setDiag] = useState('')
  const userId = session?.user.id

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const check = useCallback(async () => {
    if (!userId) return
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aal?.currentLevel === 'aal2') {
      const { data, error } = await supabase.from('profiles').select('approved,is_admin').eq('id', userId).single()
      setDiag(error ? `Lekérdezési hiba: ${error.message}` : `Profil: approved=${data?.approved}, is_admin=${data?.is_admin}, aal=${aal.currentLevel}`)
      setProfile(data ?? { approved: false, is_admin: false })
      setGate('ok')
    } else {
      setGate(aal?.nextLevel === 'aal2' ? 'verify' : 'enroll')
    }
  }, [userId])

  useEffect(() => {
    if (userId) check()
    else { setGate('loading'); setProfile(null) }
  }, [userId, check])

  if (session === undefined) return <p className="center">Betöltés…</p>
  if (!session) return <Login />
  if (gate === 'loading') return <p className="center">Betöltés…</p>
  if (gate !== 'ok') return <Mfa key={gate} mode={gate} onDone={check} />
  if (!profile?.approved) return <Pending onRefresh={check} diag={diag} />

  return (
    <>
      <header className="top">
        <strong>📚 Könyvespolc</strong>
        <nav>
          <NavLink to="/">Polcom</NavLink>
          <NavLink to="/kereses">Keresés</NavLink>
          <NavLink to="/statisztika">Statisztika</NavLink>
          <NavLink to="/baratok">Barátok</NavLink>
          <InboxLink userId={userId!} />
          <NavLink to="/beallitasok">Beállítások</NavLink>
          {profile.is_admin && <NavLink to="/admin">Admin</NavLink>}
          <LangSwitch />
          <button onClick={() => supabase.auth.signOut()}>Kilépés</button>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Shelf userId={userId!} />} />
          <Route path="/kereses" element={<Search userId={userId!} />} />
          <Route path="/statisztika" element={<Stats userId={userId!} />} />
          <Route path="/evem" element={<Wrapped userId={userId!} />} />
          <Route path="/kozos-olvasas" element={<Buddies />} />
          <Route path="/baratok" element={<Friends />} />
          <Route path="/barat/:username" element={<FriendShelf userId={userId!} />} />
          <Route path="/konyv/:id" element={<Review userId={userId!} />} />
          <Route path="/ajanlasok" element={<Discover userId={userId!} />} />
          <Route path="/u/:username" element={<UserShelf userId={userId!} />} />
          <Route path="/beallitasok" element={<Settings userId={userId!} />} />
          <Route path="/admin" element={profile.is_admin ? <Admin /> : <Navigate to="/" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  )
}
