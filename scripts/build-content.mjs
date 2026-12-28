#!/usr/bin/env node
/**
 * Valida el contenido de `content/units/*.json` y genera el catálogo ligero que usa la app.
 *
 *   node scripts/build-content.mjs                    valida todo y escribe src/content/generated/catalog.json
 *   node scripts/build-content.mjs --check <fichero>  valida un solo fichero y no escribe nada
 *
 * Las reglas son las de `content/GUIA.md`. Los límites de longitud existen para que cada
 * escena se lea de un vistazo en un móvil; no son estéticos.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const UNITS_DIR = path.join(ROOT, 'content/units')
const OUT = path.join(ROOT, 'src/content/generated/catalog.json')

const BLOCKS = ['bases', 'almacenamiento', 'servicios', 'seguridad', 'practicas']
const SOURCES = ['libro', 'practica', 'clase', 'propia', 'banco']
const WORDS_PER_SECOND = 2.7

const words = (s) => s.trim().split(/\s+/).filter(Boolean).length
const plain = (s) => String(s).replace(/[`*]/g, '')
const len = (s) => plain(s).length

/** Segundos estimados de una escena cuando no hay audio: ritmo de voz + un respiro. */
export const sceneSeconds = (say) => Math.max(2.6, words(say) / WORDS_PER_SECOND + 0.5)

function validateUnit(unit, file) {
  const errors = []
  const warn = []
  const err = (where, msg) => errors.push(`${where}: ${msg}`)
  const str = (where, v, max, { min = 1 } = {}) => {
    if (typeof v !== 'string' || len(v) < min) return err(where, 'falta o está vacío')
    if (max && len(v) > max) err(where, `${len(v)} caracteres, máximo ${max}: «${plain(v).slice(0, 50)}…»`)
  }

  const expectedId = path.basename(file, '.json')
  if (unit.id !== expectedId) err('unit.id', `debe ser «${expectedId}» (el nombre del fichero)`)
  if (!Number.isInteger(unit.order)) err('unit.order', 'debe ser un entero')
  if (!BLOCKS.includes(unit.block)) err('unit.block', `debe ser uno de ${BLOCKS.join(', ')}`)
  str('unit.short', unit.short, 10)
  str('unit.title', unit.title, 46)
  str('unit.summary', unit.summary, 150)

  const ids = new Set()
  const uniq = (where, id) => {
    if (ids.has(id)) err(where, `id repetido «${id}»`)
    ids.add(id)
  }

  const lessons = Array.isArray(unit.lessons) ? unit.lessons : []
  if (lessons.length < 5 || lessons.length > 14) err('unit.lessons', `${lessons.length} lecciones; deben ser entre 5 y 14`)
  const lessonIds = new Set(lessons.map((l) => l.id))

  const checkQuestion = (where, q, { expectId, requireLesson } = {}) => {
    if (!q || typeof q !== 'object') return err(where, 'falta la pregunta')
    if (expectId && q.id !== expectId) err(`${where}.id`, `debe ser «${expectId}»`)
    uniq(`${where}.id`, q.id)
    str(`${where}.q`, q.q, 300, { min: 12 })
    if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 5) {
      err(`${where}.options`, 'deben ser entre 3 y 5 opciones')
    } else {
      q.options.forEach((o, i) => str(`${where}.options[${i}]`, o, 130))
      if (new Set(q.options.map(plain)).size !== q.options.length) err(`${where}.options`, 'hay opciones repetidas')
    }
    const n = q.options?.length ?? 0
    if (!Array.isArray(q.answer) || q.answer.length < 1 || q.answer.some((a) => !Number.isInteger(a) || a < 0 || a >= n)) {
      err(`${where}.answer`, 'índices de respuesta inválidos')
    } else if (new Set(q.answer).size !== q.answer.length) {
      err(`${where}.answer`, 'índices repetidos')
    }
    str(`${where}.why`, q.why, 420, { min: 20 })
    if (q.whyNot !== undefined) {
      if (typeof q.whyNot !== 'object' || Array.isArray(q.whyNot)) err(`${where}.whyNot`, 'debe ser un objeto { "índice": "motivo" }')
      else
        for (const [k, v] of Object.entries(q.whyNot)) {
          const i = Number(k)
          if (!Number.isInteger(i) || i < 0 || i >= n) err(`${where}.whyNot.${k}`, 'índice fuera de rango')
          else if (q.answer?.includes(i)) err(`${where}.whyNot.${k}`, 'explica una opción que es correcta')
          str(`${where}.whyNot.${k}`, v, 260)
        }
    } else warn.push(`${where}: sin whyNot (explicar por qué falla cada opción ayuda a aprender)`)
    if (!SOURCES.includes(q.src)) err(`${where}.src`, `debe ser uno de ${SOURCES.join(', ')}`)
    if (![1, 2, 3].includes(q.level)) err(`${where}.level`, 'debe ser 1, 2 o 3')
    if (q.lesson !== undefined && !lessonIds.has(q.lesson)) err(`${where}.lesson`, `no existe la lección «${q.lesson}»`)
    // Las de `banco` pueden preguntar datos de prácticas que ningún vídeo cuenta.
    if (requireLesson && q.lesson === undefined && q.src !== 'banco') warn.push(`${where}: sin «lesson» (no se podrá enlazar al vídeo)`)
  }

  const checkVisual = (where, v) => {
    if (!v || typeof v !== 'object') return err(where, 'falta visual')
    switch (v.type) {
      case 'hook':
        str(`${where}.text`, v.text, 72)
        if (v.sub !== undefined) str(`${where}.sub`, v.sub, 90)
        break
      case 'terminal':
        if (v.title !== undefined) str(`${where}.title`, v.title, 34)
        if (!Array.isArray(v.lines) || v.lines.length < 1 || v.lines.length > 6) return err(`${where}.lines`, 'entre 1 y 6 líneas')
        v.lines.forEach((l, i) => {
          const keys = ['cmd', 'out', 'note'].filter((k) => k in l)
          if (keys.length !== 1) return err(`${where}.lines[${i}]`, 'cada línea lleva exactamente una de: cmd, out, note')
          str(`${where}.lines[${i}].${keys[0]}`, l[keys[0]], keys[0] === 'note' ? 60 : 56)
        })
        if (!v.lines.some((l) => 'cmd' in l)) err(`${where}.lines`, 'un terminal necesita al menos un cmd')
        break
      case 'anatomy':
        str(`${where}.command`, v.command, 44)
        if (!Array.isArray(v.parts) || v.parts.length < 2 || v.parts.length > 5) return err(`${where}.parts`, 'entre 2 y 5 partes')
        v.parts.forEach((p, i) => {
          str(`${where}.parts[${i}].token`, p.token, 30)
          str(`${where}.parts[${i}].label`, p.label, 46)
          if (typeof p.token === 'string' && typeof v.command === 'string' && !v.command.includes(p.token)) {
            err(`${where}.parts[${i}].token`, `«${p.token}» no aparece en el comando`)
          }
        })
        break
      case 'flow':
        if (v.title !== undefined) str(`${where}.title`, v.title, 34)
        if (!Array.isArray(v.steps) || v.steps.length < 3 || v.steps.length > 6) return err(`${where}.steps`, 'entre 3 y 6 pasos')
        v.steps.forEach((s, i) => {
          str(`${where}.steps[${i}].label`, s.label, 26)
          if (s.sub !== undefined) str(`${where}.steps[${i}].sub`, s.sub, 44)
        })
        break
      case 'compare':
        for (const side of ['left', 'right']) {
          const s = v[side]
          if (!s) { err(`${where}.${side}`, 'falta'); continue }
          str(`${where}.${side}.title`, s.title, 20)
          if (!Array.isArray(s.points) || s.points.length < 2 || s.points.length > 4) err(`${where}.${side}.points`, 'entre 2 y 4 puntos')
          else s.points.forEach((p, i) => str(`${where}.${side}.points[${i}]`, p, 48))
        }
        if (v.verdict !== undefined) str(`${where}.verdict`, v.verdict, 80)
        break
      case 'file':
        str(`${where}.path`, v.path, 40)
        if (!Array.isArray(v.lines) || v.lines.length < 1 || v.lines.length > 7) return err(`${where}.lines`, 'entre 1 y 7 líneas')
        v.lines.forEach((l, i) => {
          if (typeof l !== 'string') err(`${where}.lines[${i}]`, 'debe ser texto')
          else if (l.length > 48) err(`${where}.lines[${i}]`, `${l.length} caracteres, máximo 48`)
        })
        if (v.highlight !== undefined && (!Array.isArray(v.highlight) || v.highlight.some((h) => !Number.isInteger(h) || h < 0 || h >= v.lines.length))) {
          err(`${where}.highlight`, 'índices de línea fuera de rango (empiezan en 0)')
        }
        if (v.note !== undefined) str(`${where}.note`, v.note, 70)
        break
      case 'list':
        if (v.title !== undefined) str(`${where}.title`, v.title, 34)
        if (!Array.isArray(v.items) || v.items.length < 2 || v.items.length > 5) return err(`${where}.items`, 'entre 2 y 5 elementos')
        v.items.forEach((it, i) => str(`${where}.items[${i}]`, it, 62))
        break
      case 'fact':
        str(`${where}.big`, v.big, 12)
        str(`${where}.label`, v.label, 64)
        if (v.sub !== undefined) str(`${where}.sub`, v.sub, 80)
        break
      case 'table':
        if (v.title !== undefined) str(`${where}.title`, v.title, 34)
        if (!Array.isArray(v.headers) || v.headers.length < 2 || v.headers.length > 4) return err(`${where}.headers`, 'entre 2 y 4 columnas')
        v.headers.forEach((h, i) => str(`${where}.headers[${i}]`, h, 16))
        if (!Array.isArray(v.rows) || v.rows.length < 2 || v.rows.length > 5) return err(`${where}.rows`, 'entre 2 y 5 filas')
        v.rows.forEach((r, i) => {
          if (!Array.isArray(r) || r.length !== v.headers.length) return err(`${where}.rows[${i}]`, 'número de celdas distinto al de columnas')
          r.forEach((c, j) => str(`${where}.rows[${i}][${j}]`, c, 22))
        })
        if (v.highlightRow !== undefined && (!Number.isInteger(v.highlightRow) || v.highlightRow < 0 || v.highlightRow >= v.rows.length)) {
          err(`${where}.highlightRow`, 'fila fuera de rango (empieza en 0)')
        }
        break
      case 'trap':
        str(`${where}.text`, v.text, 96)
        str(`${where}.why`, v.why, 120)
        break
      case 'recap':
        if (!Array.isArray(v.points) || v.points.length < 2 || v.points.length > 4) return err(`${where}.points`, 'entre 2 y 4 puntos')
        v.points.forEach((p, i) => str(`${where}.points[${i}]`, p, 64))
        break
      default:
        err(`${where}.type`, `tipo de visual desconocido «${v.type}»`)
    }
  }

  lessons.forEach((l, li) => {
    const where = `lessons[${li}]`
    const expect = `${unit.id}-l${String(li + 1).padStart(2, '0')}`
    if (l.id !== expect) err(`${where}.id`, `debe ser «${expect}»`)
    uniq(`${where}.id`, l.id)
    str(`${where}.title`, l.title, 48)
    str(`${where}.concept`, l.concept, 130)
    if (![1, 2, 3].includes(l.exam)) err(`${where}.exam`, 'debe ser 1, 2 o 3')
    const scenes = Array.isArray(l.scenes) ? l.scenes : []
    if (scenes.length < 5 || scenes.length > 8) err(`${where}.scenes`, `${scenes.length} escenas; deben ser entre 5 y 8`)
    let total = 0
    scenes.forEach((s, si) => {
      const w = `${where}.scenes[${si}]`
      if (typeof s.say !== 'string' || !s.say.trim()) return err(`${w}.say`, 'falta la narración')
      const n = words(s.say)
      total += n
      if (n < 5 || n > 34) err(`${w}.say`, `${n} palabras; cada escena lleva entre 5 y 34`)
      if (/[`/\\<>{}|]|--/.test(s.say)) err(`${w}.say`, 'la narración es para el oído: sin rutas, símbolos ni flags (van en el visual)')
      checkVisual(`${w}.visual`, s.visual)
    })
    if (scenes.length) {
      if (scenes[0].visual?.type !== 'hook') err(`${where}.scenes[0]`, 'la primera escena debe ser un «hook»')
      const last = scenes[scenes.length - 1].visual?.type
      if (last !== 'recap' && last !== 'trap') err(`${where}.scenes[último]`, 'la última escena debe ser «recap» o «trap»')
      const kinds = new Set(scenes.map((s) => s.visual?.type))
      if (kinds.size < 3) err(`${where}.scenes`, 'usa al menos 3 tipos de visual distintos')
      if (total < 70 || total > 135) err(`${where}.scenes`, `${total} palabras de narración; el vídeo debe durar 30–50 s (70–135 palabras)`)
    }
    checkQuestion(`${where}.check`, l.check, { expectId: `${l.id}-q` })
    if (l.check && l.check.lesson !== undefined && l.check.lesson !== l.id) err(`${where}.check.lesson`, 'si se indica, debe ser la propia lección')
  })

  const test = Array.isArray(unit.test) ? unit.test : []
  if (test.length < 20) err('unit.test', `${test.length} preguntas; el banco del test necesita al menos 20`)
  test.forEach((q, qi) => {
    const expect = `${unit.id}-t${String(qi + 1).padStart(2, '0')}`
    checkQuestion(`test[${qi}]`, q, { expectId: expect, requireLesson: true })
  })
  const covered = new Set(test.map((q) => q.lesson).filter(Boolean))
  for (const l of lessons) if (!covered.has(l.id)) warn.push(`la lección ${l.id} no tiene ninguna pregunta en el test`)

  // La respuesta correcta no debe delatarse por posición o por ser siempre la más larga.
  const all = [...lessons.map((l) => l.check).filter(Boolean), ...test].filter((q) => Array.isArray(q.answer) && q.answer.length === 1 && Array.isArray(q.options))
  if (all.length >= 12) {
    const first = all.filter((q) => q.answer[0] === 0).length / all.length
    if (first > 0.45) warn.push(`${Math.round(first * 100)} % de respuestas correctas en la primera opción: repártelas`)
    const longest = all.filter((q) => q.options.every((o, i) => i === q.answer[0] || len(o) < len(q.options[q.answer[0]]))).length / all.length
    if (longest > 0.5) warn.push(`en el ${Math.round(longest * 100)} % de las preguntas la correcta es la opción más larga: iguala longitudes`)
  }

  return { errors, warn }
}

function toMeta(unit, audio, videos) {
  // Si la lección ya tiene voz, su duración es la real; si no, la estimada.
  const seconds = (l) => videos[l.id]?.duration ?? audio[l.id]?.scenes.reduce((t, d) => t + d, 0) ?? l.scenes.reduce((t, s) => t + sceneSeconds(s.say), 0)
  return {
    id: unit.id,
    order: unit.order,
    block: unit.block,
    short: unit.short,
    title: unit.title,
    summary: unit.summary,
    lessons: unit.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      exam: l.exam,
      seconds: Math.round(seconds(l)),
    })),
    questionIds: [...unit.lessons.map((l) => l.check.id), ...unit.test.map((q) => q.id)],
    // Vídeo al que pertenece cada pregunta (misma posición que questionIds): la app solo abre las de vídeos ya hechos.
    questionLessons: [...unit.lessons.map((l) => l.id), ...unit.test.map((q) => q.lesson ?? null)],
    testSize: unit.test.length,
  }
}

function main() {
  const args = process.argv.slice(2)
  const single = args[0] === '--check' ? args[1] : null
  const files = single
    ? [path.resolve(single)]
    : fs.existsSync(UNITS_DIR)
      ? fs.readdirSync(UNITS_DIR).filter((f) => f.endsWith('.json')).map((f) => path.join(UNITS_DIR, f))
      : []

  let failed = false
  const units = []
  for (const file of files) {
    const rel = path.relative(ROOT, file)
    let unit
    try {
      unit = JSON.parse(fs.readFileSync(file, 'utf8'))
    } catch (e) {
      console.error(`✗ ${rel}\n   JSON inválido: ${e.message}`)
      failed = true
      continue
    }
    const { errors, warn } = validateUnit(unit, file)
    if (errors.length) {
      failed = true
      console.error(`✗ ${rel} — ${errors.length} errores`)
      for (const e of errors) console.error(`   ${e}`)
    } else {
      const secs = unit.lessons.reduce((t, l) => t + l.scenes.reduce((a, s) => a + sceneSeconds(s.say), 0), 0)
      console.log(`✓ ${rel} — ${unit.lessons.length} vídeos (${Math.round(secs / 60)} min), ${unit.lessons.length + unit.test.length} preguntas`)
      units.push(unit)
    }
    for (const w of warn.slice(0, single ? 50 : 4)) console.log(`   aviso: ${w}`)
    if (!single && warn.length > 4) console.log(`   … y ${warn.length - 4} avisos más (usa --check para verlos)`)
  }

  if (failed) process.exit(1)
  if (single) return

  units.sort((a, b) => a.order - b.order)
  const seen = new Set()
  for (const u of units) {
    if (seen.has(u.order)) console.log(`   aviso: order ${u.order} repetido en ${u.id}`)
    seen.add(u.order)
  }
  const audioFile = path.join(ROOT, 'src/content/generated/audio.json')
  const audio = fs.existsSync(audioFile) ? JSON.parse(fs.readFileSync(audioFile, 'utf8')) : {}
  const videosFile = path.join(ROOT, 'src/content/generated/videos.json')
  const videos = fs.existsSync(videosFile) ? JSON.parse(fs.readFileSync(videosFile, 'utf8')) : {}
  const catalog = {
    units: units.map((u) => toMeta(u, audio, videos)),
    totals: {
      units: units.length,
      lessons: units.reduce((t, u) => t + u.lessons.length, 0),
      questions: units.reduce((t, u) => t + u.lessons.length + u.test.length, 0),
    },
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  if (!fs.existsSync(audioFile)) fs.writeFileSync(audioFile, '{}')
  fs.writeFileSync(OUT, JSON.stringify(catalog))
  console.log(`\nCatálogo: ${catalog.totals.units} temas, ${catalog.totals.lessons} vídeos, ${catalog.totals.questions} preguntas → ${path.relative(ROOT, OUT)}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
