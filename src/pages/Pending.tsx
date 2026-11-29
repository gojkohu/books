import { supabase } from '../lib/supabase'

export default function Pending({ onRefresh }: { onRefresh: () => void }) {
  return (
    <div className="card login">
      <h1>⏳ Jóváhagyásra vár</h1>
      <p>A regisztrációd megtörtént, de az oldal használatához az adminisztrátor jóváhagyása szükséges.</p>
      <button className="primary" onClick={onRefresh}>Újraellenőrzés</button>
      <button className="link" onClick={() => supabase.auth.signOut()}>Kilépés</button>
    </div>
  )
}
