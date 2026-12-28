/**
 * Ver un vídeo concreto (desde un tema, guardados, el historial o la corrección de un test).
 * Se abre en ese vídeo y, al deslizar, sigue con su pregunta y con los demás vídeos del tema,
 * en orden: no hay que salir a la lista para poner el siguiente.
 */
import { useMemo, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { X } from 'lucide-react'
import { findLesson, unitIdOf, unitMeta } from '@/content/catalog'
import { useUnit } from '@/content/useUnit'
import type { Lesson, Unit, UnitMeta } from '@/content/types'
import { Feed, type FeedCard } from '@/features/feed/Feed'
import { QuestionCard } from '@/features/feed/QuestionCard'
import { videoKey } from '@/features/feed/buildFeed'
import { LessonPlayer } from '@/features/player/LessonPlayer'
import { useProgress } from '@/state/progress'
import { Loading, Status } from '@/ui/Status'

type WatchCard = FeedCard & { kind: 'video' | 'question'; lesson: Lesson; index: number }

export function WatchPage() {
  const { lessonId = '' } = useParams()
  const meta = unitMeta(unitIdOf(lessonId))
  const { unit, error } = useUnit(meta?.id)

  if (meta?.soon.some((l) => l.id === lessonId)) {
    return (
      <Status title="Próximamente">
        Este vídeo todavía no está hecho.
        <Link to={`/temas/${meta.id}`} className="btn btn-primary mt-3">Ver los vídeos de {meta.short}</Link>
      </Status>
    )
  }
  if (!meta || (unit && !findLesson(unit, lessonId))) {
    return (
      <Status title="Ese vídeo no existe">
        <Link to="/temas" className="btn btn-primary mt-3">Ver los temas</Link>
      </Status>
    )
  }
  if (error) return <Status title="Sin conexión">{error}</Status>
  if (!unit) return <Loading />
  return <UnitWatch key={unit.id} unit={unit} meta={meta} lessonId={lessonId} />
}

function UnitWatch({ unit, meta, lessonId }: { unit: Unit; meta: UnitMeta; lessonId: string }) {
  const navigate = useNavigate()
  const autoAdvance = useProgress((s) => s.settings.autoAdvance)
  const cards = useMemo<WatchCard[]>(
    () =>
      unit.lessons.flatMap((lesson, index) => [
        { key: videoKey(lesson.id), kind: 'video' as const, lesson, index },
        { key: `q:${lesson.id}`, kind: 'question' as const, lesson, index },
      ]),
    [unit],
  )
  // El vídeo inicial se lee una vez: la dirección cambia al deslizar y el feed no debe saltar por eso.
  const startKey = useRef(videoKey(lessonId)).current
  const activeKey = useRef(startKey)
  const shown = useRef(lessonId)
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate(`/temas/${meta.id}`))

  return (
    <div className="flex h-full justify-center lg:p-6">
      <div className="relative h-full w-full overflow-hidden lg:aspect-[9/16] lg:w-auto lg:rounded-2xl lg:border lg:border-line">
        <Feed
          cards={cards}
          startKey={startKey}
          onActiveChange={(card) => {
            activeKey.current = card.key
            // La dirección sigue al vídeo que se ve: recargar o compartir abre ese mismo, y «atrás» sale de una vez.
            if (card.lesson.id !== shown.current) {
              shown.current = card.lesson.id
              navigate(`/ver/${card.lesson.id}`, { replace: true })
            }
          }}
        >
          {(card, controls) => {
            const last = card.index === unit.lessons.length - 1
            return card.kind === 'video' ? (
              <LessonPlayer
                lesson={card.lesson}
                context={`${meta.short} · ${meta.title}`}
                position={`${card.index + 1} de ${unit.lessons.length}`}
                active={controls.active}
                // Pasa solo a la pregunta, salvo que ya te hayas movido tú.
                onEnded={autoAdvance ? () => setTimeout(() => activeKey.current === card.key && controls.next(), 1400) : undefined}
                onNext={controls.next}
              />
            ) : (
              <QuestionCard
                question={card.lesson.check}
                label="Pregunta del vídeo"
                active={controls.active}
                completesLesson={card.lesson.id}
                onContinue={last ? back : controls.next}
                continueLabel={last ? 'Volver al tema' : 'Siguiente vídeo'}
                onRewatch={() => controls.goTo(videoKey(card.lesson.id))}
              />
            )
          }}
        </Feed>
        <button type="button" onClick={back} aria-label="Cerrar" className="absolute right-3 top-9 grid size-10 place-items-center rounded-full bg-ink-deep/70 text-white backdrop-blur-sm lg:top-10">
          <X className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  )
}
