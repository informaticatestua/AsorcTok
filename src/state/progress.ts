/**
 * Progreso del estudiante. Es la copia de trabajo: vive en el navegador (localStorage)
 * y, si hay sesión iniciada, `sync.ts` la mantiene igualada con Supabase.
 *
 * Funciona entera sin cuenta: así se puede probar la app antes de registrarse y el
 * progreso de invitado se conserva al entrar con Google.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { review, type QuestionState } from '@/lib/srs'
import { dayKey, DAY_MS } from '@/lib/time'

export interface LessonState {
  /** Veces vista entera. */
  views: number
  first: number
  last: number
  /** La pregunta del vídeo ya está respondida. */
  done: boolean
  /** Momento en que se guardó, o 0 si no está guardada. */
  saved: number
  /** Última modificación (para sincronizar). */
  u: number
}

export interface TestAttempt {
  id: string
  /** Id del tema, o «mock» si es un simulacro. */
  unit: string
  correct: number
  wrong: number
  blank: number
  total: number
  /** Nota sobre 10 con la penalización del examen (acierto +1, fallo −1/3). */
  score: number
  at: number
}

export interface DayState {
  lessons: number
  answers: number
}

export interface Settings {
  sound: boolean
  captions: boolean
  /** Velocidad de los vídeos: normal, una vez y media, el doble o el cuádruple. */
  speed: 1 | 1.5 | 2 | 4
  autoAdvance: boolean
  /** Vídeos nuevos al día. */
  dailyGoal: number
}

export type DirtyKind = 'lessons' | 'questions' | 'attempts' | 'days'

interface ProgressData {
  lessons: Record<string, LessonState>
  questions: Record<string, QuestionState>
  attempts: TestAttempt[]
  days: Record<string, DayState>
  /** Tema abierto y, por tema, la tarjeta por la que ibas. */
  currentUnit: string | null
  cursor: Record<string, string>
  settings: Settings
  /** Claves pendientes de subir a Supabase. */
  dirty: Record<DirtyKind, string[]>
  /** Cuenta a la que pertenece el progreso guardado en este navegador (null = de nadie todavía). */
  owner: string | null
}

interface ProgressActions {
  lessonSeen: (lessonId: string) => void
  lessonDone: (lessonId: string) => void
  toggleSaved: (lessonId: string) => void
  answer: (questionId: string, correct: boolean) => void
  addAttempt: (attempt: Omit<TestAttempt, 'id' | 'at'>) => TestAttempt
  setCursor: (unitId: string, cardKey: string) => void
  setCurrentUnit: (unitId: string) => void
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  /** Mezcla lo que llega del servidor: en cada clave gana lo más reciente. */
  mergeRemote: (remote: Pick<ProgressData, 'lessons' | 'questions' | 'attempts' | 'days'>) => void
  clearDirty: (sent: Record<DirtyKind, string[]>) => void
  reset: () => void
  /**
   * Deja el navegador listo para esta cuenta: si lo guardado era de otra, se vacía antes
   * (el progreso de cada persona vive en su cuenta, no se mezcla al compartir ordenador).
   */
  claim: (userId: string) => void
  /** Al cerrar sesión: no queda progreso de nadie en el navegador. Los ajustes se conservan. */
  release: () => void
}

export type ProgressStore = ProgressData & ProgressActions

const emptyDirty = (): Record<DirtyKind, string[]> => ({ lessons: [], questions: [], attempts: [], days: [] })

const initial: ProgressData = {
  lessons: {},
  questions: {},
  attempts: [],
  days: {},
  currentUnit: null,
  cursor: {},
  settings: { sound: true, captions: true, speed: 1, autoAdvance: true, dailyGoal: 6 },
  dirty: emptyDirty(),
  owner: null,
}

const mark = (dirty: Record<DirtyKind, string[]>, kind: DirtyKind, key: string) =>
  dirty[kind].includes(key) ? dirty : { ...dirty, [kind]: [...dirty[kind], key] }

const bumpDay = (days: Record<string, DayState>, field: keyof DayState, now: number) => {
  const key = dayKey(now)
  const day = days[key] ?? { lessons: 0, answers: 0 }
  return { key, days: { ...days, [key]: { ...day, [field]: day[field] + 1 } } }
}

const blankLesson = (now: number): LessonState => ({ views: 0, first: now, last: now, done: false, saved: 0, u: now })

export const useProgress = create<ProgressStore>()(
  persist(
    (set, get) => ({
      ...initial,

      lessonSeen: (lessonId) =>
        set((s) => {
          const now = Date.now()
          const prev = s.lessons[lessonId] ?? blankLesson(now)
          const isNew = prev.views === 0
          const day = isNew ? bumpDay(s.days, 'lessons', now) : null
          return {
            lessons: { ...s.lessons, [lessonId]: { ...prev, views: prev.views + 1, last: now, u: now } },
            days: day ? day.days : s.days,
            dirty: day ? mark(mark(s.dirty, 'lessons', lessonId), 'days', day.key) : mark(s.dirty, 'lessons', lessonId),
          }
        }),

      lessonDone: (lessonId) =>
        set((s) => {
          const now = Date.now()
          const prev = s.lessons[lessonId] ?? blankLesson(now)
          if (prev.done) return s
          return { lessons: { ...s.lessons, [lessonId]: { ...prev, done: true, u: now } }, dirty: mark(s.dirty, 'lessons', lessonId) }
        }),

      toggleSaved: (lessonId) =>
        set((s) => {
          const now = Date.now()
          const prev = s.lessons[lessonId] ?? blankLesson(now)
          return {
            lessons: { ...s.lessons, [lessonId]: { ...prev, saved: prev.saved ? 0 : now, u: now } },
            dirty: mark(s.dirty, 'lessons', lessonId),
          }
        }),

      answer: (questionId, correct) =>
        set((s) => {
          const now = Date.now()
          const day = bumpDay(s.days, 'answers', now)
          return {
            questions: { ...s.questions, [questionId]: review(s.questions[questionId], correct, now) },
            days: day.days,
            dirty: mark(mark(s.dirty, 'questions', questionId), 'days', day.key),
          }
        }),

      addAttempt: (attempt) => {
        const full: TestAttempt = { ...attempt, id: crypto.randomUUID(), at: Date.now() }
        set((s) => ({ attempts: [...s.attempts, full], dirty: mark(s.dirty, 'attempts', full.id) }))
        return full
      },

      setCursor: (unitId, cardKey) => {
        if (get().cursor[unitId] !== cardKey) set((s) => ({ cursor: { ...s.cursor, [unitId]: cardKey } }))
      },
      setCurrentUnit: (unitId) => {
        if (get().currentUnit !== unitId) set({ currentUnit: unitId })
      },
      setSetting: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),

      mergeRemote: (remote) =>
        set((s) => {
          const dirty = { ...s.dirty }
          const lessons = { ...s.lessons }
          for (const [id, r] of Object.entries(remote.lessons)) {
            const l = lessons[id]
            if (!l || r.u > l.u) lessons[id] = r
          }
          const questions = { ...s.questions }
          for (const [id, r] of Object.entries(remote.questions)) {
            const l = questions[id]
            if (!l || r.at > l.at) questions[id] = r
          }
          const days = { ...s.days }
          for (const [key, r] of Object.entries(remote.days)) {
            const l = days[key]
            days[key] = l ? { lessons: Math.max(l.lessons, r.lessons), answers: Math.max(l.answers, r.answers) } : r
          }
          const known = new Set(s.attempts.map((a) => a.id))
          const attempts = [...s.attempts, ...remote.attempts.filter((a) => !known.has(a.id))].sort((a, b) => a.at - b.at)

          // Lo que solo existe aquí, o es más nuevo aquí, queda pendiente de subir.
          for (const id of Object.keys(lessons)) if (!remote.lessons[id] || lessons[id].u > remote.lessons[id].u) dirty.lessons = [...new Set([...dirty.lessons, id])]
          for (const id of Object.keys(questions)) if (!remote.questions[id] || questions[id].at > remote.questions[id].at) dirty.questions = [...new Set([...dirty.questions, id])]
          for (const key of Object.keys(days)) {
            const r = remote.days[key]
            if (!r || days[key].lessons > r.lessons || days[key].answers > r.answers) dirty.days = [...new Set([...dirty.days, key])]
          }
          const remoteIds = new Set(remote.attempts.map((a) => a.id))
          for (const a of attempts) if (!remoteIds.has(a.id)) dirty.attempts = [...new Set([...dirty.attempts, a.id])]

          return { lessons, questions, days, attempts, dirty }
        }),

      clearDirty: (sent) =>
        set((s) => ({
          dirty: {
            lessons: s.dirty.lessons.filter((k) => !sent.lessons.includes(k)),
            questions: s.dirty.questions.filter((k) => !sent.questions.includes(k)),
            attempts: s.dirty.attempts.filter((k) => !sent.attempts.includes(k)),
            days: s.dirty.days.filter((k) => !sent.days.includes(k)),
          },
        })),

      reset: () => set((s) => ({ ...initial, dirty: emptyDirty(), owner: s.owner })),
      claim: (userId) =>
        set((s) => (s.owner && s.owner !== userId ? { ...initial, dirty: emptyDirty(), settings: s.settings, owner: userId } : { owner: userId })),
      release: () => set((s) => ({ ...initial, dirty: emptyDirty(), settings: s.settings })),
    }),
    { name: 'asorctok-progress', version: 1 },
  ),
)

// ───────────────────────── Lecturas derivadas ─────────────────────────

/** Días seguidos con actividad, contando hoy (o ayer, si hoy aún no has estudiado). */
export function streakOf(days: Record<string, DayState>, now: number = Date.now()): number {
  const active = (ts: number) => {
    const d = days[dayKey(ts)]
    return !!d && d.lessons + d.answers > 0
  }
  let cursor = active(now) ? now : now - DAY_MS
  let streak = 0
  while (active(cursor)) {
    streak++
    cursor -= DAY_MS
  }
  return streak
}

export function bestScore(attempts: TestAttempt[], unitId: string): number | null {
  const scores = attempts.filter((a) => a.unit === unitId).map((a) => a.score)
  return scores.length ? Math.max(...scores) : null
}
