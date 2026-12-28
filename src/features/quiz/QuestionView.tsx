/**
 * Una pregunta tipo test. Las opciones se comportan como un menú de arranque:
 * la elegida se invierte en ámbar, con el ratón, el dedo o el teclado (1–5 y Enter).
 *
 * Dos modos:
 *  - «practice»: al comprobar se ve qué era correcto y por qué falla cada opción.
 *  - «exam»: solo se elige; la corrección llega al terminar el test.
 */
import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Check, X } from 'lucide-react'
import type { Question } from '@/content/types'
import { Rich } from '@/lib/rich'
import { hash, rng, shuffle } from '@/lib/shuffle'
import { playResult } from '@/lib/sfx'
import { useProgress } from '@/state/progress'
import { grade, type Outcome } from './scoring'

const KEYS = 'ABCDE'

interface Props {
  question: Question
  mode: 'practice' | 'exam'
  /** Cambia el orden de las opciones entre apariciones de la misma pregunta. */
  seed?: number
  /** Las teclas solo responden en la pregunta que está en pantalla. */
  active?: boolean
  /** Modo examen: selección actual y aviso de cambio (índices originales). */
  picked?: number[]
  onPick?: (picked: number[]) => void
  /** Modo práctica: se llama una vez, al comprobar. */
  onChecked?: (outcome: Outcome, picked: number[]) => void
  /** Muestra ya la corrección (repaso del test terminado). */
  reveal?: number[]
  /** Botones que acompañan a la corrección. */
  footer?: (state: { checked: boolean; outcome: Outcome | null }) => React.ReactNode
}

export function QuestionView({ question, mode, seed = 0, active = true, picked: controlled, onPick, onChecked, reveal, footer }: Props) {
  const order = useMemo(
    () => shuffle(question.options.map((_, i) => i), rng(hash(question.id) + seed)),
    [question, seed],
  )
  const multi = question.answer.length > 1
  const [own, setOwn] = useState<number[]>(reveal ?? [])
  const [checked, setChecked] = useState(reveal !== undefined)
  const picked = controlled ?? own
  const outcome = checked ? grade(question, picked) : null

  useEffect(() => {
    setOwn(reveal ?? [])
    setChecked(reveal !== undefined)
    // Solo al cambiar de pregunta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id, seed])

  const toggle = (index: number) => {
    if (checked) return
    const next = multi ? (picked.includes(index) ? picked.filter((i) => i !== index) : [...picked, index]) : picked.includes(index) && mode === 'exam' ? [] : [index]
    if (controlled) onPick?.(next)
    else setOwn(next)
  }

  const check = () => {
    if (checked || picked.length === 0 || mode !== 'practice') return
    setChecked(true)
    const result = grade(question, picked)
    if (useProgress.getState().settings.sound) playResult(result === 'correct')
    onChecked?.(result, picked)
  }

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toUpperCase()
      const slot = /^[1-5]$/.test(key) ? Number(key) - 1 : KEYS.indexOf(key)
      if (slot >= 0 && slot < order.length && key.length === 1) {
        e.preventDefault()
        toggle(order[slot])
      } else if (e.key === 'Enter' && !checked && mode === 'practice' && picked.length) {
        e.preventDefault()
        check()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const stateOf = (index: number) => {
    const isPicked = picked.includes(index)
    if (!checked) return isPicked ? 'picked' : 'idle'
    const isRight = question.answer.includes(index)
    if (isRight) return isPicked ? 'right' : 'missed'
    return isPicked ? 'wrong' : 'idle'
  }

  const wrongPicks = checked ? picked.filter((i) => !question.answer.includes(i)) : []

  return (
    <div className="flex flex-col gap-4">
      <div>
        {question.src === 'libro' && (
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber/60 px-2.5 py-0.5 text-xs font-medium text-amber" title="Pregunta basada en las preguntas de repaso del libro de la asignatura (LPIC-2 Study Guide)">
            <BookOpen className="size-3.5" aria-hidden /> Del libro
          </p>
        )}
        <h2 className="text-[1.15rem] font-semibold leading-snug">
          <Rich text={question.q} />
        </h2>
        {multi && <p className="mt-1.5 text-sm text-amber">Varias respuestas correctas: marca todas.</p>}
      </div>

      <div className="flex flex-col gap-2" role={multi ? 'group' : 'radiogroup'} aria-label="Opciones">
        {order.map((index, slot) => {
          const state = stateOf(index)
          return (
            <button
              key={index}
              type="button"
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={picked.includes(index)}
              disabled={checked}
              data-state={state}
              className={`opt ${state === 'picked' ? 'on-amber' : ''}`}
              onClick={() => toggle(index)}
            >
              <span className="opt-key" aria-hidden>
                {state === 'right' || state === 'missed' ? <Check className="size-4 text-ok" strokeWidth={3} /> : state === 'wrong' ? <X className="size-4 text-ko" strokeWidth={3} /> : KEYS[slot]}
              </span>
              <span className="min-w-0 pt-px" style={{ overflowWrap: 'anywhere' }}>
                <Rich text={question.options[index]} />
              </span>
            </button>
          )
        })}
      </div>

      {checked && (
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-panel/60 p-4 text-[0.95rem]" aria-live="polite">
          <p className={`font-semibold ${outcome === 'correct' ? 'text-ok' : outcome === 'blank' ? 'text-mute' : 'text-ko'}`}>
            {outcome === 'correct' ? 'Correcto' : outcome === 'blank' ? 'Sin responder' : multi && wrongPicks.length === 0 ? 'Te ha faltado alguna' : 'No es esa'}
          </p>
          <p>
            <Rich text={question.why} />
          </p>
          {wrongPicks.map((i) =>
            question.whyNot?.[String(i)] ? (
              <p key={i} className="border-l-2 border-ko pl-3 text-mute">
                <span className="font-medium text-paper">Por qué no la {KEYS[order.indexOf(i)]}: </span>
                <Rich text={question.whyNot[String(i)]} />
              </p>
            ) : null,
          )}
        </div>
      )}

      {mode === 'practice' && !checked && (
        <button type="button" className="btn btn-primary" disabled={picked.length === 0} onClick={check}>
          Comprobar
        </button>
      )}
      {footer?.({ checked, outcome })}
    </div>
  )
}
