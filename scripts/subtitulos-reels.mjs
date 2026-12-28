#!/usr/bin/env node
/**
 * Saca los subtítulos de los reels del kit (palabra a palabra, con su tiempo) y los deja en
 * src/content/generated/subtitles.json para que la app los pueda enseñar debajo del vídeo.
 *
 *   node scripts/subtitulos-reels.mjs            todos los reels que ya están en la app
 *   node scripts/subtitulos-reels.mjs cap05-l03  solo ese (lo llama add-reel.mjs)
 *
 * Formato: { "<lección>": [[inicio, fin, "texto"], ...] } con los tiempos en segundos del vídeo.
 * El texto es lo que dice la voz (la misma narración que lleva el vídeo grabada arriba).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REELS = path.join(ROOT, 'Crearvideoviral-PilotoAutomatico/reels')
const OUT = path.join(ROOT, 'src/content/generated/subtitles.json')
const VIDEOS = path.join(ROOT, 'src/content/generated/videos.json')
/** Carpetas del kit que no se llaman como su lección. */
const ALIAS = { '01-incremental-o-diferencial': 'cap02-l05' }

const MAX_CHARS = 58 // dos líneas cortas en un móvil
const MIN_WORDS = 3

/** Junta las palabras en frases cortas: corta en la puntuación, en las pausas largas o al llenarse. */
export function cuesFromWords(words) {
  const cues = []
  let cur = []
  const flush = () => {
    if (!cur.length) return
    cues.push({ start: cur[0].start, end: cur[cur.length - 1].end, text: cur.map((w) => w.text).join(' ') })
    cur = []
  }
  words.forEach((w, i) => {
    cur.push(w)
    const next = words[i + 1]
    const chars = cur.map((x) => x.text).join(' ').length
    const closes = /[.?!]$/.test(w.text) || (/[,:;]$/.test(w.text) && chars >= 26)
    const pause = next && next.start - w.end >= 0.55
    const full = next && chars + next.text.length + 1 > MAX_CHARS
    if ((closes || pause || full) && (cur.length >= MIN_WORDS || !next || pause || /[.?!]$/.test(w.text))) flush()
  })
  flush()
  // Cada frase se queda un poco más en pantalla, sin pisar la siguiente.
  return cues.map((c, i) => ({ ...c, end: Math.min(c.end + 0.4, cues[i + 1] ? cues[i + 1].start : Infinity) }))
}

function cuesOfReel(dir) {
  const file = path.join(REELS, dir, 'caption_groups.json')
  if (!fs.existsSync(file)) return null
  const groups = JSON.parse(fs.readFileSync(file, 'utf8')).groups
  const words = groups.flatMap((g) => g.words).map((w) => ({ text: String(w.text).trim(), start: w.start, end: w.end })).filter((w) => w.text)
  const r = (n) => Math.round(n * 100) / 100
  return cuesFromWords(words).map((c) => [r(c.start), r(c.end), c.text])
}

const only = process.argv[2]
const open = fs.existsSync(VIDEOS) ? Object.keys(JSON.parse(fs.readFileSync(VIDEOS, 'utf8'))) : []
const result = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {}
let n = 0
for (const dir of fs.existsSync(REELS) ? fs.readdirSync(REELS) : []) {
  const id = ALIAS[dir] ?? dir
  if (only && id !== only) continue
  if (!open.includes(id)) continue
  const cues = cuesOfReel(dir)
  if (!cues) {
    console.warn(`· ${id}: sin caption_groups.json, sin subtítulos`)
    continue
  }
  result[id] = cues
  n++
}
const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)))
fs.writeFileSync(OUT, JSON.stringify(sorted))
console.log(`✓ subtítulos de ${n} reel${n === 1 ? '' : 's'} → src/content/generated/subtitles.json`)
