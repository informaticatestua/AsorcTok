/**
 * Repetición espaciada dentro de «Aprender».
 *
 * Al abrir Aprender, antes de seguir con vídeos nuevos, salen los repasos que tocan ahora:
 *
 *  - Preguntas cuyo plazo ha vencido (las cajas de `lib/srs.ts`). Si la última vez se falló,
 *    va delante el vídeo que la explica: se repite el vídeo solo cuando hace falta, porque
 *    intentar recordar sin mirar fija más que volver a verlo.
 *  - Como mucho un aviso de «toca repetir el test» de un tema ya examinado, con huecos
 *    que se alargan (1, 3, 7 y 14 días desde el último intento).
 *
 * La tanda es corta a propósito: el repaso largo está en la pestaña Repaso.
 */
import { catalog, findLesson, loadQuestions, loadUnit, openDueIds, unitIdOf, unitOpen } from '@/content/catalog'
import type { Lesson, Question, UnitMeta } from '@/content/types'
import type { QuestionState } from '@/lib/srs'
import { DAY_MS } from '@/lib/time'
import type { TestAttempt } from '@/state/progress'
import type { FeedCard } from './Feed'
import type { UnitCard } from './buildFeed'

/** Preguntas de repaso por tanda al abrir Aprender. */
export const REVIEW_BATCH = 5
/** Días hasta que toca repetir el test de un tema, según cuántas veces se ha hecho ya. */
export const RETEST_DAYS = [1, 3, 7, 14] as const

export type ReviewCard = FeedCard &
  (
    | { kind: 'review-video'; lesson: Lesson; unit: UnitMeta }
    | { kind: 'review'; question: Question; unit: UnitMeta; index: number; total: number; videoKey?: string }
    | { kind: 'retest'; unit: UnitMeta; score: number; days: number }
  )

export type AprenderCard = UnitCard | ReviewCard

export const isReviewCard = (card: AprenderCard): card is ReviewCard =>
  card.kind === 'review' || card.kind === 'review-video' || card.kind === 'retest'

/** El test de tema que más tiempo lleva esperando a repetirse, o null si no toca ninguno. */
export function retestDue(attempts: TestAttempt[], now: number = Date.now()): { unit: string; score: number; days: number } | null {
  const byUnit = new Map<string, TestAttempt[]>()
  for (const a of attempts) {
    if (!catalog.units.some((u) => u.id === a.unit && unitOpen(u))) continue // simulacros y temas sin vídeos
    byUnit.set(a.unit, [...(byUnit.get(a.unit) ?? []), a])
  }
  let best: { unit: string; score: number; days: number; overdue: number } | null = null
  for (const [unit, list] of byUnit) {
    const last = list.reduce((a, b) => (b.at > a.at ? b : a))
    const wait = RETEST_DAYS[Math.min(list.length, RETEST_DAYS.length) - 1] * DAY_MS
    const overdue = now - (last.at + wait)
    if (overdue >= 0 && (!best || overdue > best.overdue)) {
      best = { unit, score: last.score, days: Math.floor((now - last.at) / DAY_MS), overdue }
    }
  }
  return best && { unit: best.unit, score: best.score, days: best.days }
}

/** Las tarjetas de repaso que tocan ahora. La lista se fija al abrir: responder no la mueve. */
export async function loadReviewCards(states: Record<string, QuestionState>, attempts: TestAttempt[], now: number = Date.now()): Promise<ReviewCard[]> {
  const items = await loadQuestions(openDueIds(states, now).slice(0, REVIEW_BATCH))
  const cards: ReviewCard[] = []
  const shown = new Set<string>()
  for (const [index, { question, unit }] of items.entries()) {
    let videoKey: string | undefined
    // Fallada la última vez: primero el vídeo que la explica (una sola vez por vídeo).
    if (question.lesson && !states[question.id]?.last && !shown.has(question.lesson)) {
      const lesson = findLesson(await loadUnit(unitIdOf(question.lesson)), question.lesson)
      if (lesson) {
        shown.add(lesson.id)
        videoKey = `rv:${question.id}`
        cards.push({ key: videoKey, kind: 'review-video', lesson, unit })
      }
    }
    cards.push({ key: `rq:${question.id}`, kind: 'review', question, unit, index, total: items.length, videoKey })
  }
  const retest = retestDue(attempts, now)
  const retestUnit = retest && catalog.units.find((u) => u.id === retest.unit)
  if (retest && retestUnit) cards.push({ key: `rt:${retest.unit}`, kind: 'retest', unit: retestUnit, score: retest.score, days: retest.days })
  return cards
}

/**
 * Mete los repasos justo delante de la tarjeta por la que ibas (o detrás de la portada,
 * si el tema está sin empezar) y dice por cuál empezar.
 */
export function withReviews(cards: UnitCard[], cursor: string | undefined, reviews: ReviewCard[]): { cards: AprenderCard[]; startKey: string | undefined } {
  if (reviews.length === 0) return { cards, startKey: cursor }
  const at = cards.findIndex((c) => c.key === cursor)
  if (at <= 0) return { cards: [...cards.slice(0, 1), ...reviews, ...cards.slice(1)], startKey: cursor }
  return { cards: [...cards.slice(0, at), ...reviews, ...cards.slice(at)], startKey: reviews[0].key }
}
