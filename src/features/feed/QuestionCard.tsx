import { useEffect, useState } from 'react'
import { ArrowDown, RotateCcw } from 'lucide-react'
import type { Question } from '@/content/types'
import { useProgress } from '@/state/progress'
import { dayKey } from '@/lib/time'
import { QuestionView } from '@/features/quiz/QuestionView'
import { getAnswered, setAnswered } from './answered'

interface Props {
  question: Question
  /** Identifica esta tarjeta para recordar lo respondido cuando se desmonta y vuelve (solo en el feed). */
  memoryKey?: string
  /** Línea de contexto encima de la pregunta. */
  label: string
  active: boolean
  /** Si la pregunta es la de un vídeo, al responderla el vídeo cuenta como hecho. */
  completesLesson?: string
  onContinue: () => void
  continueLabel?: string
  /** Ofrece volver al vídeo cuando se falla. */
  onRewatch?: () => void
}

/** Una pregunta dentro del feed: se responde, se lee la explicación y se sigue. */
export function QuestionCard({ question, memoryKey, label, active, completesLesson, onContinue, continueLabel = 'Continuar', onRewatch }: Props) {
  const answer = useProgress((s) => s.answer)
  const lessonDone = useProgress((s) => s.lessonDone)
  const goalReached = useProgress((s) => (s.days[dayKey()]?.lessons ?? 0) >= s.settings.dailyGoal)
  // Si ya la habías respondido y la tarjeta se ha vuelto a montar, sale corregida tal como la dejaste.
  const [remembered] = useState(() => (memoryKey ? getAnswered(memoryKey) : undefined))
  const [checked, setChecked] = useState(remembered !== undefined)

  // Con la corrección a la vista, Enter sigue adelante.
  useEffect(() => {
    if (!active || !checked) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as HTMLElement).closest('a,button,input,select,textarea')) return
      e.preventDefault()
      onContinue()
    }
    // Se engancha en el siguiente ciclo para no cazar el mismo Enter que ha comprobado la respuesta.
    const timer = setTimeout(() => window.addEventListener('keydown', onKey), 0)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [active, checked, onContinue])

  return (
    <div className="thin-scroll h-full overflow-y-auto bg-ink">
      <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center px-5 py-8">
        <p className="mb-3 text-sm font-medium text-mute">{label}</p>
        <QuestionView
          question={question}
          mode="practice"
          active={active}
          reveal={remembered}
          onChecked={(outcome, picked) => {
            if (memoryKey) setAnswered(memoryKey, picked)
            setChecked(true)
            answer(question.id, outcome === 'correct')
            if (completesLesson) lessonDone(completesLesson)
          }}
          footer={({ checked, outcome }) =>
            checked ? (
              <div className="flex flex-col gap-3">
                {outcome !== 'correct' && <p className="text-sm text-mute">Volverá a salirte en el repaso dentro de unos minutos.</p>}
                <div className="flex gap-2">
                  {outcome !== 'correct' && onRewatch && (
                    <button type="button" className="btn btn-ghost" onClick={onRewatch}>
                      <RotateCcw className="size-4" aria-hidden /> Ver el vídeo
                    </button>
                  )}
                  <button type="button" className="btn btn-amber grow" onClick={onContinue}>
                    {continueLabel} <ArrowDown className="size-4" aria-hidden />
                  </button>
                </div>
                {completesLesson && goalReached && (
                  <p className="text-sm text-mute">Meta de hoy cumplida. A partir de aquí rinde más parar y volver mañana al repaso que seguir viendo vídeos.</p>
                )}
              </div>
            ) : null
          }
        />
      </div>
    </div>
  )
}
