// Polcdíszek rajzolva (SVG), hogy arányosak legyenek a könyvekkel.
// Mindegyik a polcdeszkán áll; a futónövény indái a deszka elé lelógnak.

// szív alakú pothos-levél
function Leaf({ x, y, r, s = 1, c = '#7d9a72' }: { x: number; y: number; r: number; s?: number; c?: string }) {
  return (
    <path transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} fill={c}
      d="M0 0C-4-2-7 1-6 5-5 8-2 10 0 12 2 10 5 8 6 5 7 1 4-2 0 0Z" />
  )
}

export function TrailingPlant() {
  // indák: [kezdő x, lelógás hossza, kitérés]
  const vines: [number, number, number][] = [[30, 98, -10], [44, 120, 6], [52, 76, 14]]
  return (
    <svg className="decor-plant" viewBox="0 0 80 170" width="80" height="170" aria-hidden="true">
      {vines.map(([x, len, dx], i) => {
        const end = 46 + len
        return (
          <g key={i}>
            <path d={`M${x} 22C${x + dx} 40 ${x + dx * 1.6} ${46 + len * 0.5} ${x + dx * 0.6} ${end}`}
              fill="none" stroke="#6b8a62" strokeWidth="1.4" strokeLinecap="round" />
            {Array.from({ length: Math.floor(len / 16) }, (_, k) => {
              const t = (k + 1) / (Math.floor(len / 16) + 0.5)
              const yy = 22 + (end - 22) * t
              const xx = x + dx * (t < 0.5 ? t * 2.4 : 1.6 - t) + (k % 2 ? 4 : -4)
              return <Leaf key={k} x={xx} y={yy} r={k % 2 ? -35 : 35} s={0.75 + ((k + i) % 3) * 0.12} c={k % 3 ? '#86a37b' : '#6f8f66'} />
            })}
          </g>
        )
      })}
      {/* lombkorona a cserép tetején */}
      <Leaf x={28} y={14} r={-50} s={1.1} c="#6f8f66" />
      <Leaf x={40} y={6} r={0} s={1.2} c="#86a37b" />
      <Leaf x={52} y={13} r={45} s={1.1} c="#7d9a72" />
      <Leaf x={34} y={10} r={-20} s={0.9} c="#93ae87" />
      {/* cserép – rosewood */}
      <path d="M22 22H58L54 46H26Z" fill="#b78989" />
      <path d="M20 20H60V26H20Z" fill="#a67c7b" />
      <path d="M27 30H53" stroke="#fdf9f6" strokeOpacity=".45" strokeWidth="1.5" />
    </svg>
  )
}

export function SleepingCat() {
  return (
    <svg className="decor-cat" viewBox="0 0 72 44" width="72" height="44" aria-hidden="true">
      {/* farok a test köré tekerve */}
      <path d="M14 40C4 40 2 30 10 28" fill="none" stroke="#8c6a67" strokeWidth="6" strokeLinecap="round" />
      {/* test – kenyércica */}
      <path d="M8 42C8 24 22 14 40 14 56 14 66 26 66 42Z" fill="#9b7b78" />
      <path d="M30 18C32 24 32 30 30 36M40 16C42 22 42 30 40 38" stroke="#805b5a" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity=".6" />
      {/* fej */}
      <circle cx="54" cy="26" r="12" fill="#a68683" />
      <path d="M44 20L45 8 52 16Z M58 15L64 7 65 20Z" fill="#a68683" />
      <path d="M46 16L46.5 11 50 15Z M60 14L63 10 63.5 17Z" fill="#e0cdc9" />
      {/* csukott szemek, orr */}
      <path d="M48 27Q50.5 29 53 27M57 27Q59.5 29 62 27" stroke="#3b2326" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M54 31L55.5 32.5 57 31" stroke="#67232c" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      {/* mancsok */}
      <ellipse cx="50" cy="41" rx="5" ry="2.6" fill="#b89a96" />
      <ellipse cx="60" cy="41" rx="5" ry="2.6" fill="#b89a96" />
      {/* zzz */}
      <text x="64" y="9" fontSize="8" fill="#805b5a" fontFamily="Caveat, cursive">z</text>
      <text x="68" y="4" fontSize="6" fill="#805b5a" fontFamily="Caveat, cursive">z</text>
    </svg>
  )
}

export function Candle() {
  return (
    <svg className="decor-candle" viewBox="0 0 30 54" width="30" height="54" aria-hidden="true">
      <ellipse className="flame-glow" cx="15" cy="10" rx="12" ry="12" fill="#ffd9b8" opacity=".45" />
      <path className="flame" d="M15 2C18 7 19 11 15 15 11 11 12 7 15 2Z" fill="#ffcf8a" />
      <path d="M15 15V19" stroke="#3b2326" strokeWidth="1.2" />
      <rect x="7" y="19" width="16" height="30" rx="2" fill="#f3e4df" />
      <path d="M7 23Q11 26 13 22T19 24 23 22" fill="#fdf9f6" />
      <rect x="4" y="48" width="22" height="5" rx="2.5" fill="#b78989" />
    </svg>
  )
}
