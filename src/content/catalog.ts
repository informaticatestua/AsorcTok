/**
 * Acceso al contenido. El catálogo (ligero) viaja con la app; cada tema se descarga
 * solo cuando se abre, así el primer arranque no carga los 17 temas.
 */
import catalogJson from './generated/catalog.json'
import audioJson from './generated/audio.json'
import videosJson from './generated/videos.json'
import { dueIds, type QuestionState } from '@/lib/srs'
import type { AudioManifest, BlockId, Catalog, Lesson, Question, Unit, UnitMeta, VideoManifest } from './types'

export const audioManifest = audioJson as unknown as AudioManifest
export const videoManifest = videosJson as unknown as VideoManifest

/**
 * Solo está disponible lo que ya tiene su vídeo hecho (`generated/videos.json`). El resto del
 * temario existe en `content/units`, pero la app lo enseña bloqueado, como «Próximamente»:
 * ni sale en Aprender, ni en los tests, ni en el repaso. Al añadir un vídeo se abre solo.
 */
export const isOpen = (lessonId: string) => lessonId in videoManifest

type RawMeta = Omit<UnitMeta, 'soon'> & { questionLessons: (string | null)[] }

function openMeta({ questionLessons, ...raw }: RawMeta): UnitMeta {
  const lessons = raw.lessons.filter((l) => isOpen(l.id))
  const complete = lessons.length === raw.lessons.length
  // Una pregunta se abre con su vídeo; las que no cuelgan de ninguno, cuando el tema está entero.
  const questionIds = raw.questionIds.filter((_, i) => (questionLessons[i] ? isOpen(questionLessons[i]!) : complete))
  return { ...raw, lessons, soon: raw.lessons.filter((l) => !isOpen(l.id)), questionIds }
}

const units = (catalogJson as unknown as { units: RawMeta[] }).units.map(openMeta)

/** Un tema está abierto si tiene al menos un vídeo hecho. */
export const unitOpen = (meta: UnitMeta) => meta.lessons.length > 0

export const catalog: Catalog = {
  units,
  totals: {
    units: units.filter(unitOpen).length,
    lessons: units.reduce((n, u) => n + u.lessons.length, 0),
    questions: units.reduce((n, u) => n + u.questionIds.length, 0),
  },
}

/**
 * Páginas de cada capítulo en el libro de la asignatura (LPIC-2 Study Guide, 2.ª ed., 2016),
 * según su índice: de la primera página del capítulo a la anterior al siguiente.
 */
const BOOK_PAGES: Record<string, number> = {
  cap01: 34, cap02: 56, cap03: 46, cap04: 60, cap05: 72, cap06: 44,
  cap07: 54, cap08: 80, cap09: 46, cap10: 84, cap11: 38, cap12: 36,
}

/** Páginas del libro que ya están resumidas en vídeos: cada capítulo cuenta en proporción a sus vídeos hechos. */
export const bookPagesCovered = Math.round(
  units.reduce((n, u) => n + (BOOK_PAGES[u.id] ?? 0) * (u.lessons.length / Math.max(1, u.lessons.length + u.soon.length)), 0),
)

const openQuestions = new Set(units.flatMap((u) => u.questionIds))
export const isOpenQuestion = (questionId: string) => openQuestions.has(questionId)

/** Preguntas que toca repasar ahora, solo de lo disponible. */
export const openDueIds = (states: Record<string, QuestionState>, now?: number) => dueIds(states, now).filter(isOpenQuestion)

export const BLOCKS: { id: BlockId; title: string }[] = [
  { id: 'bases', title: 'Bases' },
  { id: 'almacenamiento', title: 'Almacenamiento y red' },
  { id: 'servicios', title: 'Servicios de red' },
  { id: 'seguridad', title: 'Seguridad' },
  { id: 'practicas', title: 'Prácticas' },
]

/** Fecha del examen: marca la cuenta atrás y el ritmo recomendado. */
export const EXAM_DATE = '2027-01-11'

const loaders = import.meta.glob<{ default: Unit }>('/content/units/*.json')
const cache = new Map<string, Promise<Unit>>()

export const unitMeta = (id: string): UnitMeta | undefined => catalog.units.find((u) => u.id === id)

/** El tema tal como lo ve la app: solo los vídeos hechos y las preguntas que cuelgan de ellos. */
function openUnit(unit: Unit): Unit {
  const lessons = unit.lessons.filter((l) => isOpen(l.id))
  const complete = lessons.length === unit.lessons.length
  return { ...unit, lessons, test: unit.test.filter((q) => (q.lesson ? isOpen(q.lesson) : complete)) }
}

export function loadUnit(id: string): Promise<Unit> {
  let unit = cache.get(id)
  if (!unit) {
    const load = loaders[`/content/units/${id}.json`]
    unit = load ? load().then((m) => openUnit(m.default)) : Promise.reject(new Error(`No existe el tema «${id}»`))
    cache.set(id, unit)
    unit.catch(() => cache.delete(id))
  }
  return unit
}

/** Tema al que pertenece una lección o una pregunta: el id empieza por el id del tema. */
export function unitIdOf(id: string): string {
  return id.slice(0, id.indexOf('-'))
}

/** El siguiente tema que ya tiene vídeos. */
export function nextUnit(id: string): UnitMeta | undefined {
  const i = catalog.units.findIndex((u) => u.id === id)
  return i >= 0 ? catalog.units.slice(i + 1).find(unitOpen) : undefined
}

export function allQuestions(unit: Unit): Question[] {
  return [...unit.lessons.map((l) => l.check), ...unit.test]
}

export function findLesson(unit: Unit, lessonId: string): Lesson | undefined {
  return unit.lessons.find((l) => l.id === lessonId)
}

/** Carga las preguntas pedidas, vengan del tema que vengan, y las devuelve en el mismo orden. */
export async function loadQuestions(ids: string[]): Promise<{ question: Question; unit: UnitMeta }[]> {
  const unitIds = [...new Set(ids.map(unitIdOf))].filter((u) => unitMeta(u))
  const units = await Promise.all(unitIds.map(loadUnit))
  const byId = new Map<string, { question: Question; unit: UnitMeta }>()
  for (const unit of units) {
    const meta = unitMeta(unit.id)!
    for (const question of allQuestions(unit)) byId.set(question.id, { question, unit: meta })
  }
  return ids.flatMap((id) => byId.get(id) ?? [])
}
