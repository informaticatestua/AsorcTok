import type { Question, Unit } from '@/content/types'
import type { QuestionState } from '@/lib/srs'
import { shuffle } from '@/lib/shuffle'

export const UNIT_TEST_SIZE = 10
/** Preguntas del test de tema que vienen de temas anteriores ya estudiados. */
const CARRY_OVER = 2

type States = Record<string, QuestionState>

/**
 * Prioridad: primero lo que nunca has respondido, luego lo que fallaste, al final lo que ya sabes.
 * Con `taughtFirst`, entre lo nunca respondido va antes lo que explica algún vídeo del tema:
 * así los primeros tests comprueban lo que acabas de ver y los siguientes amplían con el resto.
 */
const priority = (states: States, taughtFirst: boolean) => (q: Question) => {
  const s = states[q.id]
  if (!s) return taughtFirst && !q.lesson ? 1 : 0
  return s.last ? 3 : 2
}

function take(pool: Question[], n: number, states: States, taughtFirst = false): Question[] {
  const rank = priority(states, taughtFirst)
  return shuffle(pool)
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, n)
}

/**
 * Las 10 preguntas del test de un tema. Dos salen de temas anteriores que ya hayas
 * estudiado: mezclar lo viejo con lo nuevo es lo que evita olvidar el tema 1 al llegar al 6.
 * Las del tema salen primero de lo que explican sus vídeos; cuando esas ya las has respondido,
 * entran las que preguntan datos que ningún vídeo cuenta.
 */
export function pickUnitTest(unit: Unit, earlier: Unit[], states: States): Question[] {
  const old = earlier.flatMap((u) => u.test).filter((q) => states[q.id])
  const carried = take(old, Math.min(CARRY_OVER, old.length), states)
  const own = take(unit.test, UNIT_TEST_SIZE - carried.length, states, true)
  return shuffle([...own, ...carried])
}

/** Simulacro: preguntas de todos los temas a partes iguales, mezcladas. */
export function pickMock(units: Unit[], size: number, states: States): Question[] {
  const perUnit = Math.ceil(size / Math.max(1, units.length))
  const picked = units.flatMap((u) => take(u.test, perUnit, states))
  return shuffle(picked).slice(0, size)
}
