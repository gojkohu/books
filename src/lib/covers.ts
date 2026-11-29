// Tartalék borítókeresés a Google Books-ban, ha az Open Library-nek nincs képe
// (magyar kiadásoknál gyakori). Kulcs nélkül a Google közös napi kerete rendszeresen
// elfogy (429), ezért csak saját, HTTP-referrerre korlátozott kulccsal használjuk.
const KEY = import.meta.env.VITE_GOOGLE_BOOKS_KEY as string | undefined

export async function googleCover(title: string, author?: string): Promise<string | null> {
  if (!KEY) return null
  const terms = [`intitle:${title}`]
  if (author) terms.push(`inauthor:${author}`)
  const params = new URLSearchParams({ q: terms.join(' '), maxResults: '5', printType: 'books', key: KEY })
  try {
    const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`)
    if (!res.ok) return null
    const data = await res.json()
    for (const item of data.items ?? []) {
      const links = item.volumeInfo?.imageLinks
      const url: string | undefined = links?.thumbnail ?? links?.smallThumbnail
      if (url) return url.replace(/^http:/, 'https:').replace('&edge=curl', '')
    }
  } catch { /* hálózati hiba: marad borító nélkül */ }
  return null
}
