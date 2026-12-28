/**
 * Sincronización con Supabase.
 *
 * El navegador es la copia de trabajo y nunca espera a la red. Al iniciar sesión se
 * descargan las filas del usuario y se mezclan con lo local (gana lo más reciente);
 * a partir de ahí cada cambio se sube solo, agrupado, un par de segundos después.
 * Si la subida falla, las claves siguen marcadas como pendientes y se reintenta.
 */
import { supabase } from '@/lib/supabase'
import type { QuestionState } from '@/lib/srs'
import { useProgress, type DayState, type DirtyKind, type LessonState, type TestAttempt } from './progress'
import { useSession } from './session'

const T = {
  lessons: 'asorctok_lessons',
  questions: 'asorctok_questions',
  attempts: 'asorctok_attempts',
  days: 'asorctok_days',
} as const

const iso = (ms: number) => new Date(ms).toISOString()
const ms = (isoDate: string | null) => (isoDate ? new Date(isoDate).getTime() : 0)

interface LessonRow { lesson_id: string; views: number; first_seen_at: string; last_seen_at: string; done: boolean; saved_at: string | null; updated_at: string }
interface QuestionRow { question_id: string; box: number; due_at: string; attempts: number; correct: number; last_correct: boolean; answered_at: string }
interface AttemptRow { id: string; unit_id: string; correct: number; wrong: number; blank: number; total: number; score: number; created_at: string }
interface DayRow { day: string; lessons: number; answers: number }

export async function pullAndMerge(userId: string) {
  if (!supabase) return
  const { setSync } = useSession.getState()
  setSync('syncing')
  const [lessons, questions, attempts, days] = await Promise.all([
    supabase.from(T.lessons).select('lesson_id,views,first_seen_at,last_seen_at,done,saved_at,updated_at').eq('user_id', userId),
    supabase.from(T.questions).select('question_id,box,due_at,attempts,correct,last_correct,answered_at').eq('user_id', userId),
    supabase.from(T.attempts).select('id,unit_id,correct,wrong,blank,total,score,created_at').eq('user_id', userId),
    supabase.from(T.days).select('day,lessons,answers').eq('user_id', userId),
  ])
  if (lessons.error || questions.error || attempts.error || days.error) {
    console.error('No se pudo descargar el progreso', lessons.error ?? questions.error ?? attempts.error ?? days.error)
    setSync('error')
    return
  }

  const remoteLessons: Record<string, LessonState> = {}
  for (const r of lessons.data as LessonRow[]) {
    remoteLessons[r.lesson_id] = { views: r.views, first: ms(r.first_seen_at), last: ms(r.last_seen_at), done: r.done, saved: ms(r.saved_at), u: ms(r.updated_at) }
  }
  const remoteQuestions: Record<string, QuestionState> = {}
  for (const r of questions.data as QuestionRow[]) {
    remoteQuestions[r.question_id] = { box: r.box, due: ms(r.due_at), n: r.attempts, ok: r.correct, last: r.last_correct, at: ms(r.answered_at) }
  }
  const remoteAttempts: TestAttempt[] = (attempts.data as AttemptRow[]).map((r) => ({
    id: r.id, unit: r.unit_id, correct: r.correct, wrong: r.wrong, blank: r.blank, total: r.total, score: Number(r.score), at: ms(r.created_at),
  }))
  const remoteDays: Record<string, DayState> = {}
  for (const r of days.data as DayRow[]) remoteDays[r.day] = { lessons: r.lessons, answers: r.answers }

  useProgress.getState().mergeRemote({ lessons: remoteLessons, questions: remoteQuestions, attempts: remoteAttempts, days: remoteDays })
  await push()
}

let pushing = false

export async function push() {
  const userId = useSession.getState().user?.id
  if (!supabase || !userId || pushing) return
  const state = useProgress.getState()
  const sent: Record<DirtyKind, string[]> = {
    lessons: [...state.dirty.lessons],
    questions: [...state.dirty.questions],
    attempts: [...state.dirty.attempts],
    days: [...state.dirty.days],
  }
  if (!sent.lessons.length && !sent.questions.length && !sent.attempts.length && !sent.days.length) {
    useSession.getState().setSync('synced')
    return
  }

  pushing = true
  useSession.getState().setSync('syncing')
  try {
    const jobs = []
    if (sent.lessons.length) {
      const rows = sent.lessons.flatMap((id) => {
        const l = state.lessons[id]
        return l ? [{ user_id: userId, lesson_id: id, views: l.views, first_seen_at: iso(l.first), last_seen_at: iso(l.last), done: l.done, saved_at: l.saved ? iso(l.saved) : null, updated_at: iso(l.u) }] : []
      })
      jobs.push(supabase.from(T.lessons).upsert(rows, { onConflict: 'user_id,lesson_id' }))
    }
    if (sent.questions.length) {
      const rows = sent.questions.flatMap((id) => {
        const q = state.questions[id]
        return q ? [{ user_id: userId, question_id: id, box: q.box, due_at: iso(q.due), attempts: q.n, correct: q.ok, last_correct: q.last, answered_at: iso(q.at) }] : []
      })
      jobs.push(supabase.from(T.questions).upsert(rows, { onConflict: 'user_id,question_id' }))
    }
    if (sent.attempts.length) {
      const rows = state.attempts
        .filter((a) => sent.attempts.includes(a.id))
        .map((a) => ({ id: a.id, user_id: userId, unit_id: a.unit, correct: a.correct, wrong: a.wrong, blank: a.blank, total: a.total, score: a.score, created_at: iso(a.at) }))
      jobs.push(supabase.from(T.attempts).upsert(rows, { onConflict: 'id' }))
    }
    if (sent.days.length) {
      const rows = sent.days.flatMap((day) => {
        const d = state.days[day]
        return d ? [{ user_id: userId, day, lessons: d.lessons, answers: d.answers }] : []
      })
      jobs.push(supabase.from(T.days).upsert(rows, { onConflict: 'user_id,day' }))
    }
    const results = await Promise.all(jobs)
    const failed = results.find((r) => r.error)
    if (failed) throw failed.error
    useProgress.getState().clearDirty(sent)
    useSession.getState().setSync('synced')
  } catch (error) {
    console.error('No se pudo subir el progreso', error)
    useSession.getState().setSync('error')
  } finally {
    pushing = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined

/** Sube los cambios pendientes un par de segundos después del último, y al volver la conexión. */
export function startAutoPush() {
  useProgress.subscribe((state, prev) => {
    if (state.dirty === prev.dirty) return
    clearTimeout(timer)
    timer = setTimeout(() => void push(), 2000)
  })
  window.addEventListener('online', () => void push())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void push()
  })
}
