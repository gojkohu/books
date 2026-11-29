// Az olvasónapló (user_books.review jsonb) szerkezete. Minden mező opcionális.
export type Character = { name: string; note: string }
export type Review = {
  genre?: string
  pages?: number | null
  published?: string // saját megjelenési év/kiadás, felülírja a katalógus évszámát
  feelings?: string[]
  feelings_other?: string
  moods?: string[]
  quote?: string
  quote_page?: string
  arc?: Partial<Record<ArcStep, string>>
  recommend?: 'yes' | 'maybe' | 'no'
  recommend_to?: string
  reread?: 'yes' | 'maybe' | 'no'
  characters?: Character[]
  summary?: string
  lessons?: string
  loved?: string
  disliked?: string
}

export const FEELINGS: { key: string; emoji: string; label: string }[] = [
  { key: 'happy', emoji: '😊', label: 'boldog' },
  { key: 'sad', emoji: '😢', label: 'szomorú' },
  { key: 'inspired', emoji: '✨', label: 'inspirált' },
  { key: 'excited', emoji: '🤩', label: 'izgatott' },
  { key: 'shocked', emoji: '😮', label: 'megdöbbent' },
  { key: 'nostalgic', emoji: '🥹', label: 'nosztalgikus' },
  { key: 'angry', emoji: '😤', label: 'dühös' },
  { key: 'calm', emoji: '😌', label: 'nyugodt' },
  { key: 'scared', emoji: '😱', label: 'ijedt' },
  { key: 'loved', emoji: '🥰', label: 'szerelmes' },
  { key: 'thoughtful', emoji: '🤔', label: 'elgondolkodó' },
  { key: 'funny', emoji: '😂', label: 'nevettem' },
]

export type ArcStep = 'start' | 'rising' | 'climax' | 'falling' | 'end'
export const ARC: { key: ArcStep; label: string; hint: string }[] = [
  { key: 'start', label: 'Kezdet', hint: 'mivel indult?' },
  { key: 'rising', label: 'Bonyodalom', hint: 'mi történt?' },
  { key: 'climax', label: 'Tetőpont', hint: 'a nagy fordulat' },
  { key: 'falling', label: 'Lecsengés', hint: 'merre tartott?' },
  { key: 'end', label: 'Befejezés', hint: 'hogyan zárult?' },
]

export const ANSWERS: { key: 'yes' | 'maybe' | 'no'; label: string }[] = [
  { key: 'yes', label: 'Igen 💛' },
  { key: 'maybe', label: 'Talán 🤍' },
  { key: 'no', label: 'Nem igazán' },
]

// Olvasási hangulat-címkék (review.moods) – ezek szerint lehet szűrni a polcot
export const MOODS: { key: string; label: string }[] = [
  { key: 'rainy', label: '🌧️ esős délután' },
  { key: 'summer', label: '☀️ nyári olvasmány' },
  { key: 'winter', label: '❄️ téli, takarós' },
  { key: 'cry', label: '😭 sírós' },
  { key: 'light', label: '🍃 könnyed' },
  { key: 'dark', label: '🖤 sötét' },
  { key: 'romance', label: '💌 romantikus' },
  { key: 'adventure', label: '🗺️ kalandos' },
  { key: 'thinking', label: '🤔 elgondolkodtató' },
  { key: 'twist', label: '🌀 plot twist' },
  { key: 'slowburn', label: '🕯️ slow burn' },
  { key: 'enemies', label: '⚔️ enemies to lovers' },
  { key: 'family', label: '🫶 found family' },
  { key: 'unputdownable', label: '📖 letehetetlen' },
]
export const moodLabel = (k: string) => MOODS.find(m => m.key === k)?.label ?? `🏷️ ${k}`
