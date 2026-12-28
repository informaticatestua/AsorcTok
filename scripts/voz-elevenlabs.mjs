#!/usr/bin/env node
/**
 * Pone voz a los vídeos con ElevenLabs, igual que el kit de vídeo: una sola toma por
 * lección (la entonación fluye de escena a escena) y marcas de tiempo por carácter,
 * de las que sale cuánto dura cada escena.
 *
 *   npm run voz -- --cuota                 créditos que quedan y cuánto costaría lo pendiente
 *   npm run voz -- cap03-l03               una lección (para escuchar la voz antes de gastar más)
 *   npm run voz -- cap03                   un tema entero
 *   npm run voz                            todo lo pendiente (para si no llegan los créditos)
 *   npm run voz -- --forzar cap03          regenera aunque ya esté hecho
 *
 * La clave y la voz se leen del `.env` del kit (ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID);
 * `--voz ID` usa otra voz. La clave no se imprime nunca.
 *
 * Ajustes de voz: los que recomienda el kit (eleven_v3, stability 0.5, style 0, tempo 1.07).
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const UNITS = path.join(ROOT, 'content/units')
const OUT = path.join(ROOT, 'public/audio')
const MANIFEST = path.join(ROOT, 'src/content/generated/audio.json')
const API = 'https://api.elevenlabs.io/v1'
const TAIL = 0.6 // silencio al final del vídeo (s)
const PARALLEL = 2 // ElevenLabs admite pocas peticiones a la vez

const args = process.argv.slice(2)
const flag = (name) => args.includes(`--${name}`)
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}
const targets = args.filter((a, i) => !a.startsWith('--') && !['--voz', '--modelo', '--tempo', '--env'].includes(args[i - 1]))

const envFile = option('env', path.join(ROOT, 'Crearvideoviral-PilotoAutomatico/.env'))
const env = Object.fromEntries(
  (fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '')
    .split('\n')
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
)
const KEY = process.env.ELEVENLABS_API_KEY || env.ELEVENLABS_API_KEY
const VOICE = option('voz', process.env.ELEVENLABS_VOICE_ID || env.ELEVENLABS_VOICE_ID)
const MODEL = option('modelo', 'eleven_v3')
const TEMPO = Number(option('tempo', '1.07'))

if (!KEY || /pega_aqui/.test(KEY)) {
  console.error('Falta la clave de ElevenLabs. Ponla con el kit: node _plantilla/herramientas/clave-voz.mjs')
  process.exit(1)
}
if (!VOICE) {
  console.error('Falta la voz: ELEVENLABS_VOICE_ID en el .env del kit, o --voz ID.')
  process.exit(1)
}

/** La narración tal como se envía: sin los símbolos de formato. */
const spoken = (say) => say.replace(/[`*]/g, '').replace(/\s+/g, ' ').trim()

const lessons = fs
  .readdirSync(UNITS)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(UNITS, f), 'utf8')).lessons.map((l) => ({ ...l, unit: f.replace('.json', '') })))
  .filter((l) => !targets.length || targets.includes(l.unit) || targets.includes(l.id))
  .map((l) => {
    const parts = l.scenes.map((s) => spoken(s.say))
    const text = parts.join(' ')
    const hash = createHash('sha1').update(JSON.stringify(['elevenlabs', VOICE, MODEL, TEMPO, text])).digest('hex').slice(0, 12)
    return { id: l.id, parts, text, hash }
  })

const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {}
const pending = lessons.filter((l) => flag('forzar') || manifest[l.id]?.hash !== l.hash || !fs.existsSync(path.join(OUT, `${l.id}.mp3`)))
const needed = pending.reduce((n, l) => n + l.text.length, 0)

async function quota() {
  const r = await fetch(`${API}/user/subscription`, { headers: { 'xi-api-key': KEY } })
  if (!r.ok) return null
  const d = await r.json()
  return { used: d.character_count, limit: d.character_limit, left: d.character_limit - d.character_count, tier: d.tier }
}

const before = await quota()
if (before) console.log(`ElevenLabs (${before.tier}): quedan ${before.left.toLocaleString('es')} créditos de ${before.limit.toLocaleString('es')}.`)
else console.log('No se ha podido leer el saldo de ElevenLabs (la clave puede no tener ese permiso).')
console.log(`Pendiente: ${pending.length} lecciones, ${needed.toLocaleString('es')} caracteres.`)
if (flag('cuota') || !pending.length) process.exit(0)

async function synthesize(lesson) {
  const r = await fetch(`${API}/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: lesson.text,
      model_id: MODEL,
      ...(MODEL === 'eleven_v3' ? {} : { language_code: 'es' }),
      voice_settings: { stability: 0.5, similarity_boost: 0.85, style: 0, use_speaker_boost: true },
    }),
  })
  if (!r.ok) {
    const body = await r.text()
    const error = new Error(`${r.status} ${body.slice(0, 300)}`)
    error.status = r.status
    error.quota = /quota|credit/i.test(body)
    throw error
  }
  const data = await r.json()
  const align = data.alignment ?? data.normalized_alignment
  const starts = align.character_start_times_seconds
  const ends = align.character_end_times_seconds
  const total = ends.at(-1)

  // Dónde empieza cada escena: el instante de su primer carácter dentro de la toma.
  const exact = align.characters.join('') === lesson.text
  let offset = 0
  const sceneStarts = lesson.parts.map((part) => {
    const at = exact ? starts[offset] : (offset / lesson.text.length) * total
    offset += part.length + 1
    return at
  })
  const scenes = sceneStarts.map((start, i) => {
    const end = i < sceneStarts.length - 1 ? sceneStarts[i + 1] : total + TAIL * TEMPO
    return Math.round(((end - (i === 0 ? 0 : start)) / TEMPO) * 1000) / 1000
  })

  const raw = path.join(os.tmpdir(), `asorctok-${lesson.id}.mp3`)
  fs.writeFileSync(raw, Buffer.from(data.audio_base64, 'base64'))
  const mp3 = path.join(OUT, `${lesson.id}.mp3`)
  // Acelera sin cambiar el tono, añade el respiro final e iguala el volumen entre vídeos.
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af', `atempo=${TEMPO},apad=pad_dur=${TAIL},loudnorm=I=-16:TP=-1.5:LRA=11`, '-ar', '44100', '-ac', '1', '-b:a', '64k', mp3])
  fs.unlinkSync(raw)
  return { src: `/audio/${lesson.id}.mp3?v=${lesson.hash}`, scenes, hash: lesson.hash, motor: 'elevenlabs', exact }
}

fs.mkdirSync(OUT, { recursive: true })
let done = 0
let stopped = null
const queue = [...pending]
async function worker() {
  while (queue.length && !stopped) {
    const lesson = queue.shift()
    try {
      const entry = await synthesize(lesson)
      const { exact, ...saved } = entry
      manifest[lesson.id] = saved
      fs.writeFileSync(MANIFEST, JSON.stringify(manifest))
      done++
      console.log(`  ✓ ${lesson.id}  ${saved.scenes.reduce((a, b) => a + b, 0).toFixed(0)} s${exact ? '' : '  (tiempos aproximados)'}`)
    } catch (error) {
      if (error.status === 401 || error.quota) stopped = error.status === 401 ? 'la clave no es válida o no tiene permiso' : 'se han acabado los créditos'
      else if (error.status === 429) {
        queue.unshift(lesson)
        await new Promise((resolve) => setTimeout(resolve, 8000))
      } else console.error(`  ✗ ${lesson.id}: ${error.message}`)
    }
  }
}
await Promise.all(Array.from({ length: PARALLEL }, worker))

const after = await quota()
console.log(`Voz: ${done} de ${pending.length} lecciones generadas.${stopped ? ` Parado: ${stopped}.` : ''}`)
if (before && after) console.log(`Créditos gastados: ${(after.used - before.used).toLocaleString('es')}. Quedan ${after.left.toLocaleString('es')}.`)
process.exit(stopped ? 2 : 0)
