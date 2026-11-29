// Cloudflare Worker: csak az /api/* kéréseket kapja (run_worker_first), minden mást
// a statikus fájlok szolgálnak ki. Az /api/link egy könyvesbolt/katalógus oldal nyilvános
// összefoglaló adataiból (og:title, og:image, ISBN…) állítja elő a könyv adatait –
// ugyanúgy, ahogy a csevegőprogramok linkelőnézetet készítenek.

type Env = { ASSETS: { fetch: (req: Request) => Promise<Response> } }

// Csak ismert könyves oldalakról olvasunk, hogy a végpont ne legyen nyílt proxy.
const ALLOWED = [
  'bookline.hu', 'libri.hu', 'moly.hu', 'lira.hu', 'alexandra.hu', 'bookker.hu',
  'regikonyvek.hu', 'antikvarium.hu', 'goodreads.com', 'openlibrary.org',
]
const allowed = (host: string) => ALLOWED.some(d => host === d || host.endsWith('.' + d))

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=86400' },
  })

function decode(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .trim()
}

// <meta property|name="key" content="..."> – az attribútumok sorrendje tetszőleges
function metas(html: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attrs: Record<string, string> = {}
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[m[1].toLowerCase()] = m[2] ?? m[3]
    const key = (attrs.property ?? attrs.name ?? attrs.itemprop)?.toLowerCase()
    if (key && attrs.content && !out.has(key)) out.set(key, decode(attrs.content))
  }
  return out
}

function parse(html: string, pageUrl: URL) {
  const m = metas(html)
  let title = m.get('og:title') ?? decode(html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? '')
  let authors: string[] = []

  const metaAuthor = m.get('book:author') ?? m.get('author')
  const descAuthor = m.get('description')?.match(/szerző:\s*([^,]+)/i)?.[1]
  if (metaAuthor && !/^https?:/.test(metaAuthor)) authors = [metaAuthor]
  else if (descAuthor) authors = [descAuthor.trim()]

  // Címformák: „Szerző: Cím” (bookline), „Cím · Szerző · Könyv” (moly),
  // „Cím (Szerző)” (libri), „Cím by Szerző” (goodreads)
  const dots = title.split(/\s+·\s+/)
  const colon = title.match(/^([^:]{2,80}):\s+(.+)$/)
  const paren = title.match(/^(.+?)\s*\(([^()]{2,80})\)$/)
  const by = title.match(/^(.+?)\s+by\s+(.+)$/)
  if (dots.length >= 2) {
    title = dots[0]; authors = [dots[1]]
  } else if (colon && (!authors.length || authors.includes(colon[1].trim()))) {
    authors = [colon[1].trim()]; title = colon[2]
  } else if (paren && !authors.length) {
    title = paren[1]; authors = [paren[2].trim()]
  } else if (by && !authors.length) {
    title = by[1]; authors = [by[2]]
  }
  title = title.replace(/\s*[|–-]\s*(bookline|libri|moly|líra|lira|alexandra|goodreads).*$/i, '').trim()

  const isbnRaw = m.get('book:isbn') ?? html.match(/\b97[89][\d-]{10,14}\b/)?.[0]
  const isbn = isbnRaw?.replace(/-/g, '')
  const yearRaw = m.get('book:release_date') ?? html.match(/Kiadás éve[^0-9]{0,60}(\d{4})/i)?.[1]
  const year = yearRaw ? parseInt(yearRaw.slice(0, 4), 10) : null

  let cover = m.get('og:image') ?? null
  if (cover) cover = new URL(cover, pageUrl).toString().replace(/^http:/, 'https:')

  return {
    title,
    authors,
    cover_url: cover,
    isbn: isbn && isbn.length === 13 ? isbn : null,
    first_publish_year: year && year > 1400 && year < 2100 ? year : null,
    url: pageUrl.toString(),
  }
}

// Karakterkódolás a fejlécből vagy a <meta charset>-ből (pl. a Libri ISO-8859-2)
async function readHtml(res: Response): Promise<string> {
  const buf = (await res.arrayBuffer()).slice(0, 600_000)
  const head = new TextDecoder('latin1').decode(buf.slice(0, 4096))
  const charset = (res.headers.get('content-type')?.match(/charset=([\w-]+)/i)?.[1]
    ?? head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ?? 'utf-8').toLowerCase()
  try { return new TextDecoder(charset).decode(buf) } catch { return new TextDecoder().decode(buf) }
}

async function link(req: Request): Promise<Response> {
  const raw = new URL(req.url).searchParams.get('url') ?? ''
  let target: URL
  try { target = new URL(raw) } catch { return json({ error: 'Érvénytelen link' }, 400) }
  if (!/^https?:$/.test(target.protocol) || !allowed(target.hostname))
    return json({ error: `Ez az oldal nem támogatott. Támogatott: ${ALLOWED.join(', ')}` }, 400)
  for (const p of [...target.searchParams.keys()]) if (/^(gclid|fbclid|utm_)/.test(p)) target.searchParams.delete(p)

  const res = await fetch(target.toString(), {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; books.tginfo.hu link preview)', 'accept-language': 'hu,en;q=0.8' },
    redirect: 'follow',
  })
  if (!allowed(new URL(res.url).hostname)) return json({ error: 'Nem támogatott átirányítás' }, 400)
  if (!res.ok) return json({ error: `Az oldal nem érhető el (${res.status})` }, 502)
  const html = await readHtml(res)
  const book = parse(html, target)
  if (!book.title) return json({ error: 'Nem találtam könyvadatot az oldalon' }, 422)
  return json(book)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url)
    if (pathname === '/api/link' && req.method === 'GET') {
      try { return await link(req) } catch { return json({ error: 'Hiba az oldal olvasásakor' }, 500) }
    }
    if (pathname.startsWith('/api/')) return json({ error: 'Nincs ilyen végpont' }, 404)
    return env.ASSETS.fetch(req)
  },
}
