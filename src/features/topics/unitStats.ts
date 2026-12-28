import type { UnitMeta } from '@/content/types'
import { isMastered, type QuestionState } from '@/lib/srs'
import type { LessonState } from '@/state/progress'

export interface UnitStats {
  /** Vídeos cuya pregunta ya está respondida. */
  done: number
  total: number
  /** Preguntas del tema que ya te sabes (acertadas con días de separación). */
  mastered: number
  questions: number
  /** 0–1. Dominio real del tema: se mide por preguntas, no por vídeos vistos. */
  mastery: number
}

export function unitStats(meta: UnitMeta, lessons: Record<string, LessonState>, questions: Record<string, QuestionState>): UnitStats {
  const done = meta.lessons.filter((l) => lessons[l.id]?.done).length
  const mastered = meta.questionIds.filter((id) => isMastered(questions[id])).length
  return { done, total: meta.lessons.length, mastered, questions: meta.questionIds.length, mastery: meta.questionIds.length ? mastered / meta.questionIds.length : 0 }
}
