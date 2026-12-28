import type { Lesson, Question, Unit } from '@/content/types'
import type { FeedCard } from './Feed'

export type UnitCard = FeedCard &
  (
    | { kind: 'intro' }
    | { kind: 'video'; lesson: Lesson; index: number }
    | { kind: 'question'; question: Question; lessonId: string; role: 'check' | 'recall' }
    | { kind: 'gate' }
  )

export const videoKey = (lessonId: string) => `v:${lessonId}`

/**
 * Orden de las tarjetas de un tema:
 *
 *   portada → [vídeo → su pregunta] × N → puerta del test
 *
 * y, cada dos vídeos, una pregunta sobre algo de dos vídeos atrás. Esa pregunta con
 * retraso es la que de verdad obliga a recuperar de memoria: la que va justo después
 * del vídeo se contesta con lo que aún tienes en la cabeza.
 */
export function buildUnitFeed(unit: Unit): UnitCard[] {
  const cards: UnitCard[] = [{ key: 'intro', kind: 'intro' }]
  const used = new Set<string>()
  unit.lessons.forEach((lesson, index) => {
    cards.push({ key: videoKey(lesson.id), kind: 'video', lesson, index })
    cards.push({ key: `q:${lesson.check.id}`, kind: 'question', question: lesson.check, lessonId: lesson.id, role: 'check' })
    if (index >= 2 && index % 2 === 0) {
      const earlier = unit.lessons[index - 2]
      const recall = unit.test.find((q) => q.lesson === earlier.id && q.level <= 2 && !used.has(q.id))
      if (recall) {
        used.add(recall.id)
        cards.push({ key: `r:${recall.id}`, kind: 'question', question: recall, lessonId: earlier.id, role: 'recall' })
      }
    }
  })
  cards.push({ key: 'gate', kind: 'gate' })
  return cards
}
