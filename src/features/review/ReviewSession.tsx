/** Una sesión de repaso: como mucho 20 preguntas de las que tocan, con final. */
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadQuestions, openDueIds } from '@/content/catalog'
import type { Question, UnitMeta } from '@/content/types'
import { Feed, type FeedCard } from '@/features/feed/Feed'
import { QuestionCard } from '@/features/feed/QuestionCard'
import { useProgress } from '@/state/progress'
import { Loading, Status } from '@/ui/Status'
import { SESSION_SIZE } from './ReviewPage'

type Card = FeedCard & ({ kind: 'question'; question: Question; unit: UnitMeta } | { kind: 'end' })

export function ReviewSession() {
  const [items, setItems] = useState<{ question: Question; unit: UnitMeta }[]>()
  const [failed, setFailed] = useState(false)

  // La lista se fija al entrar: responder cambia qué toca, y la sesión no debe moverse bajo los pies.
  useEffect(() => {
    const ids = openDueIds(useProgress.getState().questions).slice(0, SESSION_SIZE)
    loadQuestions(ids).then(setItems, () => setFailed(true))
  }, [])

  const cards = useMemo<Card[]>(
    () => (items ? [...items.map((it) => ({ key: it.question.id, kind: 'question' as const, ...it })), { key: 'end', kind: 'end' as const }] : []),
    [items],
  )

  if (failed) return <Status title="Sin conexión">No se han podido cargar las preguntas.</Status>
  if (!items) return <Loading />
  if (items.length === 0) {
    return (
      <Status title="Nada que repasar ahora">
        <Link to="/repaso" className="btn btn-primary mt-3">Volver</Link>
      </Status>
    )
  }

  return (
    <div className="flex h-full justify-center lg:p-6">
      <div className="h-full w-full overflow-hidden lg:aspect-[9/16] lg:w-auto lg:rounded-2xl lg:border lg:border-line">
        <Feed cards={cards}>
          {(card, controls) =>
            card.kind === 'question' ? (
              <QuestionCard
                question={card.question}
                label={`Repaso · ${card.unit.short} · ${cards.indexOf(card) + 1} de ${items.length}`}
                active={controls.active}
                onContinue={controls.next}
              />
            ) : (
              <SessionEnd ids={items.map((it) => it.question.id)} />
            )
          }
        </Feed>
      </div>
    </div>
  )
}

function SessionEnd({ ids }: { ids: string[] }) {
  const questions = useProgress((s) => s.questions)
  const answeredNow = ids.filter((id) => Date.now() - (questions[id]?.at ?? 0) < 60 * 60_000)
  const right = answeredNow.filter((id) => questions[id].last).length
  return (
    <div className="flex h-full flex-col justify-center gap-4 bg-ink p-7">
      <h2 className="font-display text-4xl font-bold leading-none">Repaso hecho</h2>
      <p className="text-lg text-mute">
        {answeredNow.length === 0
          ? 'No has respondido ninguna. Siguen esperándote.'
          : `${right} de ${answeredNow.length} bien. Las que has fallado vuelven en unos minutos; las acertadas, dentro de unos días.`}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link to="/" className="btn btn-amber">Seguir aprendiendo</Link>
        <Link to="/repaso" className="btn btn-ghost">Volver al repaso</Link>
      </div>
    </div>
  )
}
