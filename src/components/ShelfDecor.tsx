// Polcdíszek rajzolva (SVG), hogy arányosak legyenek a könyvekkel.
// Mindegyik a polcdeszkán áll; a futónövény indái a deszka elé lelógnak.
// A színek a Mauve Mood palettához igazodnak, a zöldek tompított zsályák.

// szív alakú pothos-levél, középérrel és világosabb fél oldallal
function Leaf({ x, y, r, s = 1, c = '#7f9b74' }: { x: number; y: number; r: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path fill={c} d="M0 0C-3.5-2.6-7.4-.4-7.2 3.8-7 7.6-3.4 10.4 0 13 3.4 10.4 7 7.6 7.2 3.8 7.4-.4 3.5-2.6 0 0Z" />
      <path fill="#ffffff" opacity=".16" d="M0 0C3.5-2.6 7.4-.4 7.2 3.8 7 7.6 3.4 10.4 0 13Z" />
      <path d="M0 1.2V11.5" stroke="#4f6b49" strokeWidth=".6" strokeLinecap="round" opacity=".55" />
    </g>
  )
}

// egy inda: sima görbe, rajta váltakozó oldalú levelekkel
function Vine({ x, len, sway, seed }: { x: number; len: number; sway: number; seed: number }) {
  const y0 = 24, y1 = 46 + len
  const pt = (t: number) => {
    // kubikus Bézier ugyanazokkal a pontokkal, mint a path
    const p0 = [x, y0], p1 = [x + sway, y0 + 20], p2 = [x + sway * 1.5, y0 + (y1 - y0) * 0.55], p3 = [x + sway * 0.5, y1]
    const u = 1 - t
    return [0, 1].map(i => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i])
  }
  const n = Math.max(3, Math.floor(len / 13))
  const greens = ['#6f8f66', '#7f9b74', '#8fab83', '#9cb58f']
  return (
    <g>
      <path d={`M${x} ${y0}C${x + sway} ${y0 + 20} ${x + sway * 1.5} ${y0 + (y1 - y0) * 0.55} ${x + sway * 0.5} ${y1}`}
        fill="none" stroke="#647f5b" strokeWidth="1.1" strokeLinecap="round" />
      {Array.from({ length: n }, (_, k) => {
        const t = 0.22 + (k / n) * 0.78
        const [px, py] = pt(t)
        const side = (k + seed) % 2 ? 1 : -1
        const s = 0.95 - t * 0.35 // a levelek az inda végén kisebbek
        return <Leaf key={k} x={px + side * 2.2} y={py - 1} r={side * (38 + ((k * 7 + seed) % 14))} s={s} c={greens[(k + seed) % greens.length]} />
      })}
    </g>
  )
}

export function TrailingPlant() {
  return (
    <svg className="decor-plant" viewBox="0 0 80 170" width="80" height="170" aria-hidden="true">
      <defs>
        <linearGradient id="pot" x1="0" x2="1">
          <stop offset="0" stopColor="#a67c7b" /><stop offset=".45" stopColor="#c99c9a" /><stop offset="1" stopColor="#9b7170" />
        </linearGradient>
      </defs>
      <Vine x={28} len={96} sway={-9} seed={0} />
      <Vine x={40} len={122} sway={5} seed={1} />
      <Vine x={52} len={78} sway={12} seed={2} />
      {/* lombkorona a cserép tetején */}
      <Leaf x={24} y={16} r={-62} s={1.05} c="#6f8f66" />
      <Leaf x={56} y={15} r={58} s={1.05} c="#7f9b74" />
      <Leaf x={33} y={9} r={-28} s={1.1} c="#8fab83" />
      <Leaf x={47} y={8} r={26} s={1.1} c="#6f8f66" />
      <Leaf x={40} y={3} r={0} s={1.15} c="#9cb58f" />
      {/* cserép: rosewood, peremmel, fénnyel és árnyékkal */}
      <path d="M23 24H57L53.5 45Q53 46.5 51.5 46.5H28.5Q27 46.5 26.5 45Z" fill="url(#pot)" />
      <rect x="20.5" y="19.5" width="39" height="6.5" rx="1.6" fill="#b78989" />
      <rect x="20.5" y="19.5" width="39" height="2" rx="1" fill="#ffffff" opacity=".28" />
      <path d="M27 30.5H53" stroke="#fdf9f6" strokeOpacity=".5" strokeWidth="1.2" strokeDasharray="1.5 3" strokeLinecap="round" />
      <path d="M27 26H53L52.6 28H27.4Z" fill="#5e3a3c" opacity=".15" />
    </svg>
  )
}

export function SleepingCat() {
  return (
    <svg className="decor-cat" viewBox="0 0 76 46" width="76" height="46" aria-hidden="true">
      <defs>
        <radialGradient id="fur" cx=".45" cy=".35" r=".75">
          <stop offset="0" stopColor="#b3918d" /><stop offset="1" stopColor="#8f6e6b" />
        </radialGradient>
      </defs>
      {/* árnyék a deszkán */}
      <ellipse cx="38" cy="44.5" rx="32" ry="1.8" fill="#5e3a3c" opacity=".18" />
      {/* test – kenyércica */}
      <path d="M7 44C6 28 19 16 37 15 54 14 66 24 67 44Z" fill="url(#fur)" />
      {/* cirmos csíkok */}
      <path d="M24 20Q27 27 25 33M32 16.5Q35 24 33 31M40 15.5Q43 22 41.5 29" stroke="#7a5856" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".5" />
      {/* farok a test elé tekerve */}
      <path d="M11 41C14 46 32 46 40 42.5" fill="none" stroke="#8f6e6b" strokeWidth="5.2" strokeLinecap="round" />
      <path d="M36 43.3 40 42.5" stroke="#7a5856" strokeWidth="5.2" strokeLinecap="round" />
      {/* fej */}
      <ellipse cx="56" cy="29" rx="12.5" ry="11" fill="#a88683" />
      <path d="M45.5 24 46.5 11.5 54 19.5Z M58.5 18.5 65.5 10.5 67 24Z" fill="#a88683" />
      <path d="M47.6 19.5 48 14.5 51.6 18.6Z M61 17.6 64.5 13.6 65.3 20Z" fill="#e0cdc9" />
      {/* homlok-csíkok */}
      <path d="M54 19.5V22.5M57 19V22.8M60 19.6V22.4" stroke="#7a5856" strokeWidth="1.2" strokeLinecap="round" opacity=".55" />
      {/* pofa: világos folt, csukott szemek, orr, száj, pirosság */}
      <ellipse cx="56.5" cy="34" rx="6.5" ry="4.2" fill="#c9b0ac" />
      <path d="M48.6 29.2Q51 31.2 53.4 29.2M59.6 29.2Q62 31.2 64.4 29.2" stroke="#3b2326" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M55.3 32.2H57.7L56.5 33.6Z" fill="#b78989" />
      <path d="M56.5 33.6Q55.5 35.4 54 34.6M56.5 33.6Q57.5 35.4 59 34.6" stroke="#5e3a3c" strokeWidth=".8" fill="none" strokeLinecap="round" />
      <ellipse cx="49.5" cy="33" rx="2.2" ry="1.2" fill="#e0a9a9" opacity=".55" />
      <ellipse cx="63.5" cy="33" rx="2.2" ry="1.2" fill="#e0a9a9" opacity=".55" />
      {/* bajusz */}
      <path d="M50 34.5 43 33.5M50 35.6 43.5 36.4M63 34.5 70 33.5M63 35.6 69.5 36.4" stroke="#fdf9f6" strokeWidth=".55" opacity=".8" strokeLinecap="round" />
      {/* mancsok */}
      <ellipse cx="50" cy="43.2" rx="4.6" ry="2.4" fill="#c4a6a2" />
      <ellipse cx="60" cy="43.2" rx="4.6" ry="2.4" fill="#c4a6a2" />
      <path d="M48.5 42.6V44M50.5 42.6V44M58.5 42.6V44M60.5 42.6V44" stroke="#8f6e6b" strokeWidth=".6" strokeLinecap="round" />
      {/* zzz */}
      <g fill="#805b5a" fontFamily="Caveat, cursive" className="zzz">
        <text x="66" y="10" fontSize="7.5">z</text>
        <text x="70.5" y="5" fontSize="5.5">z</text>
      </g>
    </svg>
  )
}

export function Candle() {
  return (
    <svg className="decor-candle" viewBox="0 0 34 56" width="34" height="56" aria-hidden="true">
      <defs>
        <radialGradient id="glow"><stop offset="0" stopColor="#ffe2c2" stopOpacity=".9" /><stop offset="1" stopColor="#ffe2c2" stopOpacity="0" /></radialGradient>
        <linearGradient id="wax" x1="0" x2="1">
          <stop offset="0" stopColor="#ead8d3" /><stop offset=".45" stopColor="#fbf3f0" /><stop offset="1" stopColor="#e2cdc8" />
        </linearGradient>
        <linearGradient id="jar" x1="0" x2="1">
          <stop offset="0" stopColor="#cfadab" stopOpacity=".55" /><stop offset=".5" stopColor="#ffffff" stopOpacity=".25" /><stop offset="1" stopColor="#b78989" stopOpacity=".55" />
        </linearGradient>
      </defs>
      <circle className="flame-glow" cx="17" cy="16" r="15" fill="url(#glow)" />
      {/* láng */}
      <path className="flame" d="M17 6C20.2 11 21 14.6 17 18.6 13 14.6 13.8 11 17 6Z" fill="#ffc77a" />
      <path className="flame" d="M17 10.5C18.4 13 18.6 15 17 17 15.4 15 15.6 13 17 10.5Z" fill="#fff4dc" />
      <path d="M17 18.6V22" stroke="#3b2326" strokeWidth="1" strokeLinecap="round" />
      {/* gyertya üvegpohárban */}
      <rect x="9" y="22" width="16" height="27" rx="1.5" fill="url(#wax)" />
      <path d="M9 24.5Q12 27 14 23.6T20 25.4 25 23.4V22H9Z" fill="#fdf9f6" />
      <path d="M6.5 20.5H27.5V50.5Q27.5 53.5 24.5 53.5H9.5Q6.5 53.5 6.5 50.5Z" fill="url(#jar)" stroke="#b78989" strokeOpacity=".5" strokeWidth=".8" />
      <path d="M9 24V49" stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" strokeLinecap="round" />
      {/* címke */}
      <rect x="11" y="36" width="12" height="7" rx="1" fill="#67232c" opacity=".85" />
      <path d="M13 39.5H21" stroke="#f3e4df" strokeWidth=".8" strokeLinecap="round" />
    </svg>
  )
}
