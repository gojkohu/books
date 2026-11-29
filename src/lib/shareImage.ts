// Megosztható képek (Instagram-/TikTok-sztori méret, 1080×1920) rajzolása vászonra.
// A borítók a saját /api/img proxyn át töltődnek, hogy a kép menthető legyen.

import { t } from './i18n'

export const W = 1080, H = 1920
export const C = {
  lace: '#f3eae2', blush: '#e0cdc9', rose: '#b78989', mauve: '#cfadab', merlot: '#67232c', plum: '#805b5a', ink: '#3b2326', paper: '#fdf9f6',
}
const SERIF = 'Fraunces, Georgia, serif'
const HAND = 'Caveat, "Segoe Print", cursive'

export async function ensureFonts() {
  try {
    await Promise.all([
      document.fonts.load(`600 80px ${SERIF}`), document.fonts.load(`500 80px ${SERIF}`), document.fonts.load(`500 80px ${HAND}`),
    ])
  } catch { /* ha nem tölt be, marad a tartalék betűtípus */ }
}

export function loadCover(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null)
  return new Promise(resolve => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = `/api/img?url=${encodeURIComponent(url)}`
  })
}

export function canvas() {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  return { c, g }
}

// háttér: antique lace, pöttyös jegyzetlap, lágy fény felül
export function background(g: CanvasRenderingContext2D) {
  g.fillStyle = C.lace; g.fillRect(0, 0, W, H)
  const glow = g.createRadialGradient(W / 2, 0, 0, W / 2, 0, 1100)
  glow.addColorStop(0, '#fffaf6'); glow.addColorStop(1, '#fffaf600')
  g.fillStyle = glow; g.fillRect(0, 0, W, H)
  g.fillStyle = '#805b5a26'
  for (let y = 30; y < H; y += 44) for (let x = 30; x < W; x += 44) { g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill() }
}

export function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w
    if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w } else cur = t
    if (lines.length === maxLines) break
  }
  if (lines.length < maxLines && cur) lines.push(cur)
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) {
    let last = lines[maxLines - 1]
    while (g.measureText(last + '…').width > maxW && last.length > 1) last = last.slice(0, -1)
    lines[maxLines - 1] = last.trimEnd() + '…'
  }
  return lines
}

export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'center') {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y)
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(x, y, w, h, r)
}

// washi tape csík
export function tape(g: CanvasRenderingContext2D, x: number, y: number, w: number, rot: number, color = C.blush) {
  g.save(); g.translate(x, y); g.rotate(rot)
  g.fillStyle = color; g.globalAlpha = .9; g.fillRect(-w / 2, -22, w, 44)
  g.globalAlpha = .35; g.fillStyle = '#fff'
  for (let i = -w / 2; i < w / 2; i += 22) { g.beginPath(); g.moveTo(i, -22); g.lineTo(i + 11, -22); g.lineTo(i + 33, 22); g.lineTo(i + 22, 22); g.fill() }
  g.restore()
}

// polaroid borító (ha nincs borító, pasztell helykitöltő a címmel)
export function polaroid(g: CanvasRenderingContext2D, img: HTMLImageElement | null, title: string, cx: number, top: number, w: number, rot: number, caption?: string) {
  const h = w * 1.5, pad = 26, capH = caption ? 110 : 26
  g.save(); g.translate(cx, top + (h + pad + capH) / 2); g.rotate(rot)
  g.shadowColor = '#5e3a3c55'; g.shadowBlur = 40; g.shadowOffsetY = 18
  g.fillStyle = '#fff'; g.fillRect(-w / 2 - pad, -(h + pad + capH) / 2, w + pad * 2, h + pad + capH)
  g.shadowColor = 'transparent'
  const ix = -w / 2, iy = -(h + pad + capH) / 2 + pad
  if (img) {
    const r = Math.max(w / img.width, h / img.height)
    const sw = w / r, sh = h / r
    g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, ix, iy, w, h)
  } else {
    g.fillStyle = C.merlot; g.fillRect(ix, iy, w, h)
    g.font = `600 52px ${SERIF}`; g.fillStyle = C.lace; g.textAlign = 'center'
    wrap(g, title, w - 60, 5).forEach((l, i) => g.fillText(l, 0, iy + 140 + i * 66))
  }
  if (caption) text(g, caption, 0, iy + h + 78, `500 64px ${HAND}`, C.merlot)
  g.restore()
  tape(g, cx - w / 2 + 10, top + 6, 190, -0.5, C.blush)
  tape(g, cx + w / 2 - 10, top + 6, 190, 0.5, C.mauve)
}

export function progressBar(g: CanvasRenderingContext2D, x: number, y: number, w: number, pct: number) {
  roundRect(g, x, y, w, 34, 17); g.fillStyle = '#e8d9d4'; g.fill()
  if (pct > 0) {
    const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, C.mauve); gr.addColorStop(1, C.merlot)
    roundRect(g, x, y, Math.max(34, (w * pct) / 100), 34, 17); g.fillStyle = gr; g.fill()
  }
}

export function footer(g: CanvasRenderingContext2D) {
  text(g, t('📚 Könyvespolc · #booktok #olvasónapló'), W / 2, H - 80, `500 46px ${HAND}`, C.plum)
}

export function toBlob(c: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise(res => { try { c.toBlob(b => res(b), 'image/png') } catch { res(null) } })
}

// Megosztás (telefonon a megosztási menü, pl. Instagram), különben letöltés
export async function shareOrDownload(blob: Blob, filename: string, title: string) {
  const file = new File([blob], filename, { type: 'image/png' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return 'shared' } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  download(blob, filename)
  return 'downloaded'
}

export function download(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

export const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'konyv'
