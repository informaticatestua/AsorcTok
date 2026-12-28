import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { BOX_INTERVALS_MS, dueIds, isMastered, MAX_BOX, review } from '../src/lib/srs'
import { DAY_MS, dayKey } from '../src/lib/time'
import { examScore, grade } from '../src/features/quiz/scoring'
import { beatAt, beatsOf, buildTimeline, locate } from '../src/content/timeline'
import { buildUnitFeed } from '../src/features/feed/buildFeed'
import { loadReviewCards, REVIEW_BATCH, retestDue, withReviews, type ReviewCard } from '../src/features/feed/reviewPlan'
import { pickUnitTest, UNIT_TEST_SIZE } from '../src/features/quiz/pickQuestions'
import { streakOf } from '../src/state/progress'
import type { Question, Unit } from '../src/content/types'

const units: Unit[] = readdirSync('content/units')
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(`content/units/${f}`, 'utf8')))

const q = (answer: number[]): Question => ({ id: 'x-q', q: '¿?', options: ['a', 'b', 'c', 'd'], answer, why: '', src: 'propia', level: 1 })

describe('repaso espaciado', () => {
  const now = 1_800_000_000_000

  it('un fallo devuelve la pregunta a la primera caja y la trae en minutos', () => {
    const known = review(review(review(undefined, true, now), true, now), true, now)
    const failed = review(known, false, now)
    expect(failed.box).toBe(0)
    expect(failed.due - now).toBe(BOX_INTERVALS_MS[0])
    expect(failed.n).toBe(4)
    expect(failed.ok).toBe(3)
  })

  it('acertando siempre vuelve en los días 1, 4, 8 y 13', () => {
    let state = review(undefined, true, now)
    let at = state.due
    const days: number[] = []
    for (let i = 0; i < 4; i++) {
      state = review(state, true, at)
      at = state.due
      days.push(Math.round((at - now) / DAY_MS))
    }
    expect(days).toEqual([1, 4, 8, 13])
    expect(state.box).toBe(MAX_BOX)
  })

  it('una pregunta solo cuenta como dominada tras acertarla con días de separación', () => {
    const once = review(undefined, true, now)
    expect(isMastered(once)).toBe(false)
    expect(isMastered(review(review(once, true, now), true, now))).toBe(true)
  })

  it('en la cola de repaso van primero los fallos', () => {
    const states = { bien: review(undefined, true, now - 2 * DAY_MS), mal: review(undefined, false, now - DAY_MS) }
    expect(dueIds(states, now)).toEqual(['mal', 'bien'])
    expect(dueIds(states, now - 3 * DAY_MS)).toEqual([])
  })
})

describe('puntuación de examen', () => {
  it('acierto +1, fallo −1/3, en blanco 0', () => {
    expect(examScore(10, 0, 10)).toBe(10)
    expect(examScore(7, 3, 10)).toBe(6)
    expect(examScore(5, 0, 10)).toBe(5)
    expect(examScore(0, 10, 10)).toBe(0)
  })

  it('la respuesta múltiple exige marcar exactamente las correctas', () => {
    expect(grade(q([1, 3]), [3, 1])).toBe('correct')
    expect(grade(q([1, 3]), [1])).toBe('wrong')
    expect(grade(q([1, 3]), [1, 3, 0])).toBe('wrong')
    expect(grade(q([2]), [])).toBe('blank')
  })
})

describe('racha', () => {
  it('cuenta días seguidos y perdona el día de hoy si aún no has estudiado', () => {
    const now = new Date(2027, 0, 5, 10).getTime()
    const day = (offset: number) => dayKey(now - offset * DAY_MS)
    const active = { lessons: 1, answers: 0 }
    expect(streakOf({ [day(1)]: active, [day(2)]: active }, now)).toBe(2)
    expect(streakOf({ [day(0)]: active, [day(1)]: active, [day(3)]: active }, now)).toBe(2)
    expect(streakOf({ [day(2)]: active }, now)).toBe(0)
  })
})

describe('línea de tiempo', () => {
  it('todos los pasos de una escena quedan a la vista al 80 %', () => {
    expect(beatAt(0, 4)).toMatchObject({ shown: 1 })
    expect(beatAt(0.41, 4).shown).toBe(3)
    expect(beatAt(0.8, 4)).toEqual({ shown: 4, within: 1 })
  })
})

describe.each(units.map((u) => [u.id, u] as const))('contenido de %s', (_id, unit) => {
  it('cada vídeo dura entre 25 y 60 s y sus escenas están bien encadenadas', () => {
    for (const lesson of unit.lessons) {
      const timeline = buildTimeline(lesson)
      expect(timeline.total, lesson.id).toBeGreaterThan(25)
      expect(timeline.total, lesson.id).toBeLessThan(60)
      expect(locate(timeline, timeline.total + 5).scene).toBe(lesson.scenes.length - 1)
      for (const scene of lesson.scenes) expect(beatsOf(scene.visual)).toBeGreaterThan(0)
    }
  })

  it('el feed alterna vídeo y pregunta, y termina en la puerta del test', () => {
    const cards = buildUnitFeed(unit)
    expect(cards[0].kind).toBe('intro')
    expect(cards.at(-1)!.kind).toBe('gate')
    expect(new Set(cards.map((c) => c.key)).size).toBe(cards.length)
    cards.forEach((card, i) => {
      if (card.kind !== 'video') return
      const next = cards[i + 1]
      expect(next.kind === 'question' && next.role === 'check' && next.lessonId === card.lesson.id).toBe(true)
    })
    const recalls = cards.filter((c) => c.kind === 'question' && c.role === 'recall')
    expect(recalls.length).toBeGreaterThan(0)
  })

  it('el test del tema saca 10 preguntas distintas', () => {
    const picked = pickUnitTest(unit, [], {})
    expect(picked).toHaveLength(UNIT_TEST_SIZE)
    expect(new Set(picked.map((p) => p.id)).size).toBe(UNIT_TEST_SIZE)
  })

  it('el test del tema pregunta antes lo que explican sus vídeos', () => {
    const base = unit.test[0]
    const taught = Array.from({ length: 12 }, (_, i) => ({ ...base, id: `x-a${i}`, lesson: unit.lessons[0].id }))
    const extra = Array.from({ length: 30 }, (_, i) => ({ ...base, id: `x-b${i}`, lesson: undefined }))
    const mixed = { ...unit, test: [...extra, ...taught] }
    expect(pickUnitTest(mixed, [], {}).every((q) => q.lesson)).toBe(true)
    // Respondidas las de los vídeos, entran las que ningún vídeo explica.
    const seen = Object.fromEntries(taught.map((q) => [q.id, { box: 1, due: 0, n: 1, ok: 1, last: true, at: 0 }]))
    expect(pickUnitTest(mixed, [], seen).every((q) => !q.lesson)).toBe(true)
  })
})

describe('repetición espaciada en Aprender', () => {
  const now = Date.UTC(2027, 0, 5, 12)
  const attempt = (unit: string, daysAgo: number, score = 6) => ({ id: `${unit}-${daysAgo}`, unit, correct: 6, wrong: 3, blank: 1, total: 10, score, at: now - daysAgo * DAY_MS })
  const state = (last: boolean, due = now - 1000) => ({ box: last ? 1 : 0, due, n: 1, ok: last ? 1 : 0, last, at: due - DAY_MS })
  const unit = units.find((u) => u.id === 'cap02')!

  it('el test de un tema vuelve al día, a los 3, a los 7 y a los 14', () => {
    expect(retestDue([], now)).toBeNull()
    expect(retestDue([attempt('cap02', 0.1)], now)).toBeNull()
    expect(retestDue([attempt('cap02', 2, 7.3)], now)).toEqual({ unit: 'cap02', score: 7.3, days: 2 })
    // Con dos intentos el hueco ya es de 3 días.
    expect(retestDue([attempt('cap02', 5), attempt('cap02', 2)], now)).toBeNull()
    expect(retestDue([attempt('cap02', 9), attempt('cap02', 4)], now)?.unit).toBe('cap02')
    // Los simulacros no cuentan, y gana el tema que más tiempo lleva esperando.
    expect(retestDue([attempt('mock', 30)], now)).toBeNull()
    expect(retestDue([attempt('cap02', 2), attempt('cap03', 6)], now)?.unit).toBe('cap03')
  })

  it('lo que fallaste vuelve con su vídeo delante; lo que acertaste, solo la pregunta', async () => {
    const failed = unit.lessons[0].check.id
    const right = unit.lessons[1].check.id
    const cards = await loadReviewCards({ [failed]: state(false), [right]: state(true), [unit.lessons[2].check.id]: state(true, now + DAY_MS) }, [attempt('cap02', 2)], now)
    expect(cards.map((c) => c.kind)).toEqual(['review-video', 'review', 'review', 'retest'])
    expect(cards[0].kind === 'review-video' && cards[0].lesson.id).toBe(unit.lessons[0].id)
    expect(cards[1].kind === 'review' && cards[1].question.id).toBe(failed)
    expect(cards[1].kind === 'review' && cards[1].videoKey).toBe(cards[0].key)
    expect(cards[2].kind === 'review' && cards[2].videoKey).toBeUndefined()
  })

  it('la tanda de repaso es corta', async () => {
    const due = Object.fromEntries(unit.lessons.map((l) => [l.check.id, state(true)]))
    const cards = await loadReviewCards(due, [], now)
    expect(cards.filter((c) => c.kind === 'review')).toHaveLength(REVIEW_BATCH)
  })

  it('los repasos van justo delante de donde ibas, sin romper el orden del tema', () => {
    const feed = buildUnitFeed(unit)
    const reviews: ReviewCard[] = [{ key: 'rt:cap03', kind: 'retest', unit: { id: 'cap03' } as never, score: 5, days: 3 }]
    expect(withReviews(feed, 'gate', [])).toEqual({ cards: feed, startKey: 'gate' })

    const cursor = feed[5].key
    const mid = withReviews(feed, cursor, reviews)
    expect(mid.startKey).toBe('rt:cap03')
    expect(mid.cards.map((c) => c.key)).toEqual([...feed.slice(0, 5).map((c) => c.key), 'rt:cap03', ...feed.slice(5).map((c) => c.key)])

    // Tema sin empezar: primero la portada, luego los repasos.
    const fresh = withReviews(feed, undefined, reviews)
    expect(fresh.startKey).toBeUndefined()
    expect(fresh.cards.slice(0, 3).map((c) => c.key)).toEqual(['intro', 'rt:cap03', feed[1].key])
  })
})
