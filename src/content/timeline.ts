import type { AudioManifest, Lesson, Visual } from './types'

const WORDS_PER_SECOND = 2.7

/** Segundos de una escena sin audio: ritmo de voz más un respiro. Igual que en scripts/build-content.mjs. */
export function sceneSeconds(say: string): number {
  const words = say.trim().split(/\s+/).filter(Boolean).length
  return Math.max(2.6, words / WORDS_PER_SECOND + 0.5)
}

/** Número de pasos en los que se va descubriendo cada visual. */
export function beatsOf(v: Visual): number {
  switch (v.type) {
    case 'hook':
      return v.sub ? 2 : 1
    case 'terminal':
      return v.lines.length
    case 'anatomy':
      return v.parts.length + 1
    case 'flow':
      return v.steps.length
    case 'compare':
      return v.verdict ? 3 : 2
    case 'file':
      return 1 + (v.highlight?.length ? 1 : 0) + (v.note ? 1 : 0)
    case 'list':
      return v.items.length
    case 'fact':
      return v.sub ? 3 : 2
    case 'table':
      return v.rows.length + (v.highlightRow !== undefined ? 1 : 0)
    case 'trap':
      return 2
    case 'recap':
      return v.points.length
  }
}

export interface TimedScene {
  start: number
  dur: number
  beats: number
}

export interface Timeline {
  scenes: TimedScene[]
  total: number
}

export function buildTimeline(lesson: Lesson, audio?: AudioManifest[string]): Timeline {
  let t = 0
  const scenes = lesson.scenes.map((s, i) => {
    const dur = audio?.scenes[i] ?? sceneSeconds(s.say)
    const scene = { start: t, dur, beats: beatsOf(s.visual) }
    t += dur
    return scene
  })
  return { scenes, total: t }
}

export interface Playhead {
  /** Índice de la escena en curso. */
  scene: number
  /** Avance dentro de la escena, de 0 a 1. */
  p: number
}

export function locate(timeline: Timeline, t: number): Playhead {
  const last = timeline.scenes.length - 1
  for (let i = 0; i <= last; i++) {
    const s = timeline.scenes[i]
    if (t < s.start + s.dur || i === last) return { scene: i, p: Math.min(1, Math.max(0, (t - s.start) / s.dur)) }
  }
  return { scene: 0, p: 0 }
}

/**
 * Cuántos pasos están ya a la vista y cuánto lleva recorrido el último.
 * Todo queda descubierto al 80 % de la escena, para que dé tiempo a leerlo entero.
 */
export function beatAt(p: number, beats: number): { shown: number; within: number } {
  const x = Math.min(0.9999, p / 0.8) * beats
  if (p >= 0.8) return { shown: beats, within: 1 }
  return { shown: Math.floor(x) + 1, within: x - Math.floor(x) }
}
