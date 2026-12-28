/**
 * Repaso espaciado con cajas de Leitner.
 *
 * Cada pregunta vive en una caja. Si aciertas sube una caja y tarda más en volver;
 * si fallas vuelve a la primera y reaparece en la misma sesión. Los intervalos son
 * cortos a propósito: están pensados para un examen a dos o tres semanas vista,
 * donde lo que rinde es volver a recuperar cada dato tres o cuatro veces separadas.
 */
import { DAY_MS } from './time'

/**
 * Tiempo hasta el siguiente repaso según la caja a la que llega la pregunta.
 * Acertando siempre, una pregunta vuelve a los 10 min y en los días 1, 4, 8 y 13:
 * huecos del 20–40 % del tiempo que falta, que es lo que mejor funciona cuando el
 * examen está a una o dos semanas (Cepeda et al., 2008).
 */
export const BOX_INTERVALS_MS = [10 * 60_000, 1 * DAY_MS, 3 * DAY_MS, 4 * DAY_MS, 5 * DAY_MS] as const
export const MAX_BOX = BOX_INTERVALS_MS.length - 1
/** A partir de esta caja la pregunta cuenta como dominada. */
export const MASTERED_BOX = 2

export interface QuestionState {
  box: number
  /** Momento en que vuelve a tocar (ms). */
  due: number
  /** Veces respondida y veces acertada. */
  n: number
  ok: number
  /** Resultado de la última respuesta. */
  last: boolean
  /** Momento de la última respuesta (ms). */
  at: number
}

export function review(prev: QuestionState | undefined, correct: boolean, now: number = Date.now()): QuestionState {
  const box = correct ? Math.min(MAX_BOX, (prev?.box ?? -1) + 1) : 0
  return {
    box,
    due: now + BOX_INTERVALS_MS[box],
    n: (prev?.n ?? 0) + 1,
    ok: (prev?.ok ?? 0) + (correct ? 1 : 0),
    last: correct,
    at: now,
  }
}

export const isDue = (s: QuestionState, now: number = Date.now()) => s.due <= now
export const isMastered = (s: QuestionState | undefined) => !!s && s.last && s.box >= MASTERED_BOX

/** Preguntas que tocan ahora: primero las falladas, luego las que llevan más tiempo esperando. */
export function dueIds(states: Record<string, QuestionState>, now: number = Date.now()): string[] {
  return Object.entries(states)
    .filter(([, s]) => isDue(s, now))
    .sort(([, a], [, b]) => Number(a.last) - Number(b.last) || a.due - b.due)
    .map(([id]) => id)
}
