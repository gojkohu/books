// A részletes értékelés szempontjai (a kulcsok kerülnek az adatbázisba, a felirat bármikor változhat)
export const CRITERIA: { key: string; label: string; hint: string }[] = [
  { key: 'story', label: 'Történet', hint: 'cselekmény, ötlet' },
  { key: 'characters', label: 'Szereplők', hint: 'hitelesség, fejlődés' },
  { key: 'style', label: 'Írásmód', hint: 'stílus, nyelvezet' },
  { key: 'mood', label: 'Hangulat', hint: 'atmoszféra' },
  { key: 'pace', label: 'Olvasmányosság', hint: 'tempó, „letehetetlenség”' },
]

export function average(r: Record<string, number> | null | undefined): number | null {
  const v = Object.values(r ?? {}).filter(n => n >= 1 && n <= 5)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

export const fmt = (n: number) => n.toLocaleString('hu-HU', { maximumFractionDigits: 1 })
