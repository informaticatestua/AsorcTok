import type { Question } from '@/content/types'

export type Outcome = 'correct' | 'wrong' | 'blank'

/** Una pregunta solo es correcta si se marcan exactamente todas las opciones correctas. */
export function grade(question: Question, picked: number[]): Outcome {
  if (picked.length === 0) return 'blank'
  const right = picked.length === question.answer.length && question.answer.every((a) => picked.includes(a))
  return right ? 'correct' : 'wrong'
}

/** Nota sobre 10 con la regla del examen: acierto +1, fallo −1/3, en blanco 0. Nunca baja de 0. */
export function examScore(correct: number, wrong: number, total: number): number {
  if (total === 0) return 0
  return Math.max(0, Math.round(((correct - wrong / 3) / total) * 100) / 10)
}

export const PASS_SCORE = 5
export const MASTERY_SCORE = 7
