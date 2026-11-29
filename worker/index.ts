// Cloudflare Worker: csak az /api/* kéréseket kapja (run_worker_first), minden mást
// a statikus fájlok szolgálnak ki. Az /api/link egy könyvesbolt/katalógus oldal nyilvános
// összefoglaló adataiból (og:title, og:image, ISBN…) állítja elő a könyv adatait –
// ugyanúgy, ahogy a csevegőprogramok linkelőnézetet készítenek.

type Env = {
  ASSETS: { fetch: (req: Request) => Promise<Response> }
  AI: { run: (model: string, input: Record<string, unknown>) => Promise<{ translated_text?: string; response?: unknown }> }
  SUPABASE_URL: string
  SUPABASE_KEY: string // nyilvános (publishable) kulcs, a token ellenőrzéséhez
}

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

// Bookline keresés (a robots.txt engedi a /search/search.action oldalt): a magyar
// kiadások legnagyobb nyilvános listája. Csak „könyv” típusú tételeket adunk vissza.
async function search(req: Request): Promise<Response> {
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().slice(0, 120)
  if (q.length < 2) return json([])
  const res = await fetch(`https://bookline.hu/search/search.action?${new URLSearchParams({ searchfield: q })}`, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; books.tginfo.hu search)', 'accept-language': 'hu' },
  })
  if (!res.ok) return json({ error: `Bookline nem elérhető (${res.status})` }, 502)
  const html = await readHtml(res)
  const re = /<a class="o-product-figure__anchor" title="([^"]+)" href="([^"]+)"><img[^>]*data-interchange="\[([^,\]]+)/g
  const out = []
  for (const m of html.matchAll(re)) {
    const label = decode(m[1])
    if (!/\skönyv$/.test(label)) continue // e-könyv, hangoskönyv, egyéb termék kimarad
    const name = label.replace(/\s+(antikvár\s+)?könyv$/, '')
    const colon = name.match(/^([^:]{2,120}):\s+(.+)$/)
    const path = decode(m[2]).replace(/&ca=[^&]*/, '')
    out.push({
      source: 'bookline',
      source_id: path,
      title: colon ? colon[2] : name,
      authors: colon ? colon[1].split(/\s*,\s*/) : [],
      cover_url: m[3].startsWith('http') ? m[3] : null,
      languages: [],
      first_publish_year: null,
    })
    if (out.length >= 15) break
  }
  return json(out)
}

// Borítókép-proxy a megosztható képekhez: a böngésző csak azonos forrású (vagy CORS-os) képet
// rajzolhat vászonra úgy, hogy utána menteni is lehessen. Csak ismert borító-tárhelyekről.
const IMG_HOSTS = [
  ...ALLOWED, 'archive.org', 'googleusercontent.com', 'books.google.com', 'wikimedia.org',
  'media-amazon.com', 'ssl-images-amazon.com', 'gr-assets.com', 'static.libri.hu',
]
const imgAllowed = (host: string) => IMG_HOSTS.some(d => host === d || host.endsWith('.' + d))

async function img(req: Request): Promise<Response> {
  const raw = new URL(req.url).searchParams.get('url') ?? ''
  let u: URL
  try { u = new URL(raw) } catch { return new Response('bad url', { status: 400 }) }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return new Response('bad url', { status: 400 })
  if (!imgAllowed(u.hostname)) return new Response('host not allowed', { status: 403 })
  let res = await fetch(u.toString(), { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (konyvespolc)' } })
  // átirányítás (pl. covers.openlibrary.org → archive.org) csak engedélyezett helyre
  for (let i = 0; i < 4 && res.status >= 300 && res.status < 400; i++) {
    const next = new URL(res.headers.get('location') ?? '', u)
    if (!imgAllowed(next.hostname)) return new Response('redirect not allowed', { status: 403 })
    u = next
    res = await fetch(u.toString(), { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (konyvespolc)' } })
  }
  const type = res.headers.get('content-type') ?? ''
  const len = Number(res.headers.get('content-length') ?? 0)
  if (!res.ok || !type.startsWith('image/') || len > 5_000_000) return new Response('not an image', { status: 415 })
  return new Response(res.body, {
    headers: { 'content-type': type, 'cache-control': 'public, max-age=604800', 'x-content-type-options': 'nosniff' },
  })
}

// Gépi fordítás a tagok saját szövegeihez (Workers AI, m2m100). Csak bejelentkezett tagoknak,
// a fordítás gyorsítótárba kerül, így ugyanazt a szöveget nem fordítjuk újra.
const LANG_NAME: Record<string, string> = { hu: 'hungarian', en: 'english' }
async function translate(req: Request, env: Env): Promise<Response> {
  const auth = req.headers.get('authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return json({ error: 'login required' }, 401)
  const body = await req.json().catch(() => null) as { text?: string; to?: string } | null
  const text = (body?.text ?? '').trim()
  const to = body?.to === 'hu' ? 'hu' : 'en'
  if (!text || text.length > 2000) return json({ error: 'bad text' }, 400)
  // forrásnyelv: magyar ékezetek vagy jellegzetes szavak alapján
  const from = /[áéíóöőúüű]|\b(és|hogy|nem|egy|volt|ez|az|de|meg|már)\b/i.test(text) ? 'hu' : 'en'
  if (from === to) return json({ text, from, to, same: true })

  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`v2:${from}>${to}:${text}`)))]
    .map(b => b.toString(16).padStart(2, '0')).join('')
  const cacheKey = new Request(`https://books-cache.internal/translate/${hash}`)
  const cache = (caches as unknown as { default: Cache }).default
  const hit = await cache.match(cacheKey)
  if (hit) return new Response(hit.body, { headers: { 'content-type': 'application/json; charset=utf-8' } })

  const user = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { authorization: auth, apikey: env.SUPABASE_KEY } })
  if (!user.ok) return json({ error: 'login required' }, 401)

  // nagy nyelvi modell a jobb minőségért (érzelmek, szólások); hiba esetén a kisebb fordítómodell
  let translated: string | undefined
  try {
    const out = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
      messages: [
        { role: 'system', content: `You are a literary translator. Translate the user's text from ${LANG_NAME[from]} to ${LANG_NAME[to]}. It is a personal note about a book. Keep the meaning, tone, emojis and line breaks. Reply with the translation only, no quotes, no explanations.` },
        { role: 'user', content: text },
      ],
      max_tokens: 1024, temperature: 0.2,
    })
    translated = asText(out.response).trim() || undefined
  } catch { /* tartalék modell */ }
  if (!translated) {
    const out = await env.AI.run('@cf/meta/m2m100-1.2b', { text, source_lang: LANG_NAME[from], target_lang: LANG_NAME[to] })
    translated = out.translated_text
  }
  const res = json({ text: translated ?? text, from, to })
  await cache.put(cacheKey, new Response(res.clone().body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=2592000' } }))
  return res
}

// Oldalszám felismerése egy könyvoldal fotóján (Workers AI képfelismerő modell).
// A kép a böngészőben kicsinyítve érkezik (base64 JPEG); csak bejelentkezett tagoknak.
async function member(req: Request, env: Env) {
  const auth = req.headers.get('authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return false
  const u = await fetch(env.SUPABASE_URL + '/auth/v1/user', { headers: { authorization: auth, apikey: env.SUPABASE_KEY } })
  return u.ok
}
const PAGE_PROMPT = 'This is a photo of a book page (one page or two facing pages) OR a screenshot/photo of an e-reader or reading app. ' +
  'For a printed book: find the printed page numbers (usually small numbers in a top or bottom corner, or centred at the bottom); ' +
  'ignore chapter numbers, years and other numbers in the text. ' +
  'For an e-reader: find the reading progress percentage (e.g. "45%") and, if shown, the current page and the total pages (e.g. "Page 120 of 320"). ' +
  'Answer ONLY with JSON like {"pages":[123,124],"percent":null,"total":null} or {"pages":[120],"percent":45,"total":320}. ' +
  'Use [] and null for anything not visible.'

// a modell néha már feldolgozott JSON-objektumot ad vissza szöveg helyett
const asText = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v))

type PageInfo = { pages: number[]; percent: number | null; total: number | null }
function parsePages(txt: string): PageInfo {
  const m = txt.match(/\{[\s\S]*?\}/)
  let j: { pages?: unknown[]; percent?: unknown; total?: unknown } = {}
  try { j = m ? JSON.parse(m[0]) : {} } catch { j = { pages: txt.match(/\d{1,4}/g) ?? [] } }
  const num = (v: unknown, max: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 && n <= max ? n : null }
  const pages = [...new Set((j.pages ?? []).map(Number).filter(n => Number.isInteger(n) && n > 0 && n < 5000))].sort((a, b) => a - b).slice(0, 4)
  return { pages, percent: num(j.percent, 100), total: num(j.total, 20000) }
}

async function pageNumber(req: Request, env: Env): Promise<Response> {
  if (!(await member(req, env))) return json({ error: 'login required' }, 401)
  const body = await req.json().catch(() => null) as { image?: string } | null
  const image = body?.image ?? ''
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(image) || image.length > 1_500_000) return json({ error: 'bad image' }, 400)
  let answer = ''
  try {
    const out = await env.AI.run('@cf/meta/llama-4-scout-17b-16e-instruct', {
      messages: [{ role: 'user', content: [{ type: 'text', text: PAGE_PROMPT }, { type: 'image_url', image_url: { url: image } }] }],
      max_tokens: 100, temperature: 0,
    })
    answer = asText(out.response)
  } catch (e) {
    // tartalék: Llama 3.2 Vision (első használatkor a licenc elfogadása kell)
    const bytes = [...Uint8Array.from(atob(image.split(',')[1]), c => c.charCodeAt(0))]
    const run = () => env.AI.run('@cf/meta/llama-3.2-11b-vision-instruct', { prompt: PAGE_PROMPT, image: bytes, max_tokens: 100 })
    try { answer = asText((await run()).response) } catch {
      await env.AI.run('@cf/meta/llama-3.2-11b-vision-instruct', { prompt: 'agree' }).catch(() => null)
      answer = asText((await run()).response)
    }
    if (!answer) throw e
  }
  return json(parsePages(answer), 200)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url)
    if (pathname === '/api/search' && req.method === 'GET') {
      try { return await search(req) } catch { return json({ error: 'Hiba a keresésben' }, 500) }
    }
    if (pathname === '/api/link' && req.method === 'GET') {
      try { return await link(req) } catch { return json({ error: 'Hiba az oldal olvasásakor' }, 500) }
    }
    if (pathname === '/api/img' && req.method === 'GET') {
      try { return await img(req) } catch { return new Response('error', { status: 502 }) }
    }
    if (pathname === '/api/translate' && req.method === 'POST') {
      try { return await translate(req, env) } catch (e) { return json({ error: 'Fordítási hiba: ' + (e as Error).message }, 502) }
    }
    if (pathname === '/api/pagenum' && req.method === 'POST') {
      try { return await pageNumber(req, env) } catch (e) { return json({ error: 'Felismerési hiba: ' + (e as Error).message }, 502) }
    }
    if (pathname.startsWith('/api/')) return json({ error: 'Nincs ilyen végpont' }, 404)
    return env.ASSETS.fetch(req)
  },
}
