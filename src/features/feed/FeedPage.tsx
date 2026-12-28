/**
 * Aprender: el feed de un tema, con la lista de vídeos al lado en pantallas anchas.
 * Antes de seguir con vídeos nuevos salen los repasos espaciados que tocan (`reviewPlan.ts`).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, ListChecks, Play, RotateCcw } from 'lucide-react'
import { catalog, nextUnit, unitMeta, unitOpen } from '@/content/catalog'
import { useUnit } from '@/content/useUnit'
import type { Unit, UnitMeta } from '@/content/types'
import { LessonPlayer } from '@/features/player/LessonPlayer'
import { bestScore, useProgress } from '@/state/progress'
import { dayKey, formatClock } from '@/lib/time'
import { Loading, Status } from '@/ui/Status'
import { Feed, type FeedControls } from './Feed'
import { QuestionCard } from './QuestionCard'
import { buildUnitFeed, videoKey } from './buildFeed'
import { isReviewCard, loadReviewCards, withReviews, type AprenderCard, type ReviewCard } from './reviewPlan'

export function FeedPage() {
  const { unitId } = useParams()
  const meta = unitId ? unitMeta(unitId) : undefined
  const { unit, error } = useUnit(meta?.id)
  const setCurrentUnit = useProgress((s) => s.setCurrentUnit)

  useEffect(() => {
    if (meta) setCurrentUnit(meta.id)
  }, [meta, setCurrentUnit])

  // Los repasos que tocan se calculan una vez al entrar: responder cambia qué toca, y el feed no debe moverse bajo los pies.
  const [reviews, setReviews] = useState<ReviewCard[]>()
  useEffect(() => {
    let alive = true
    setReviews(undefined)
    const { questions, attempts } = useProgress.getState()
    loadReviewCards(questions, attempts).then(
      (cards) => alive && setReviews(cards),
      () => alive && setReviews([]), // sin repasos antes que sin feed
    )
    return () => {
      alive = false
    }
  }, [meta?.id])

  if (!meta) {
    return (
      <Status title="Ese tema no existe">
        <Link to="/temas" className="btn btn-primary mt-3">Ver los temas</Link>
      </Status>
    )
  }
  if (!unitOpen(meta)) {
    return (
      <Status title="Próximamente">
        Los vídeos de {meta.short} todavía no están hechos.
        <Link to="/temas" className="btn btn-primary mt-3">Ver los temas disponibles</Link>
      </Status>
    )
  }
  if (error) return <Status title="Sin conexión">{error}</Status>
  if (!unit || !reviews) return <Loading />
  return <UnitFeed key={unit.id} unit={unit} meta={meta} reviews={reviews} />
}

function UnitFeed({ unit, meta, reviews }: { unit: Unit; meta: UnitMeta; reviews: ReviewCard[] }) {
  // La tarjeta por la que ibas se lee una vez: si se leyera en cada render, el feed saltaría al guardar el cursor.
  const cursor = useRef(useProgress.getState().cursor[unit.id]).current
  const { cards, startKey } = useMemo(() => withReviews(buildUnitFeed(unit), cursor, reviews), [unit, cursor, reviews])
  const setCursor = useProgress((s) => s.setCursor)
  const autoAdvance = useProgress((s) => s.settings.autoAdvance)
  const feed = useRef<Pick<FeedControls, 'goTo' | 'next'>>(null)
  const activeKey = useRef(startKey)
  const context = `${meta.short} · ${meta.title}`

  return (
    <div className="flex h-full justify-center lg:gap-8 lg:p-6">
      <div className="h-full w-full overflow-hidden lg:aspect-[9/16] lg:w-auto lg:rounded-2xl lg:border lg:border-line">
        <Feed cards={cards} startKey={startKey} handle={feed} onActiveChange={(card) => {
            activeKey.current = card.key
            // Los repasos no mueven el «por dónde ibas» del tema.
            if (!isReviewCard(card)) setCursor(unit.id, card.key)
          }}
        >
          {(card: AprenderCard, controls) => {
            switch (card.kind) {
              case 'intro':
                return <IntroCard meta={meta} onStart={controls.next} />
              case 'video':
                return (
                  <LessonPlayer
                    lesson={card.lesson}
                    context={context}
                    position={`${card.index + 1} de ${unit.lessons.length}`}
                    active={controls.active}
                    // Pasa solo a la pregunta, salvo que ya te hayas movido tú.
                    onEnded={autoAdvance ? () => setTimeout(() => activeKey.current === card.key && controls.next(), 1400) : undefined}
                    onNext={controls.next}
                  />
                )
              case 'question':
                return (
                  <QuestionCard
                    question={card.question}
                    memoryKey={`${unit.id}/${card.key}`}
                    label={card.role === 'check' ? 'Pregunta del vídeo' : '¿Te acuerdas? Esto era de hace dos vídeos'}
                    active={controls.active}
                    completesLesson={card.role === 'check' ? card.lessonId : undefined}
                    onContinue={controls.next}
                    onRewatch={() => controls.goTo(videoKey(card.lessonId))}
                  />
                )
              case 'gate':
                return <GateCard meta={meta} />
              case 'review-video':
                return (
                  <LessonPlayer
                    lesson={card.lesson}
                    context={`Repaso · ${card.unit.short} · ${card.unit.title}`}
                    active={controls.active}
                    onEnded={autoAdvance ? () => setTimeout(() => activeKey.current === card.key && controls.next(), 1400) : undefined}
                    onNext={controls.next}
                  />
                )
              case 'review':
                return (
                  <QuestionCard
                    question={card.question}
                    memoryKey={`${unit.id}/${card.key}`}
                    label={`Repaso espaciado · ${card.unit.short} · ${card.index + 1} de ${card.total}`}
                    active={controls.active}
                    onContinue={controls.next}
                    onRewatch={card.videoKey ? () => controls.goTo(card.videoKey!) : undefined}
                  />
                )
              case 'retest':
                return <RetestCard unit={card.unit} score={card.score} days={card.days} onSkip={controls.next} />
            }
          }}
        </Feed>
      </div>
      <UnitAside meta={meta} onPick={(lessonId) => feed.current?.goTo(videoKey(lessonId))} />
    </div>
  )
}

/** Preguntas del test del tema: 10, o menos mientras el tema no tenga todos sus vídeos. */
const testSize = (meta: UnitMeta) => Math.min(10, meta.questionIds.length - meta.lessons.length)

function IntroCard({ meta, onStart }: { meta: UnitMeta; onStart: () => void }) {
  const seconds = meta.lessons.reduce((t, l) => t + l.seconds, 0)
  const done = useProgress((s) => meta.lessons.filter((l) => s.lessons[l.id]?.done).length)
  return (
    <div className="on-cobalt flex h-full flex-col justify-end gap-5 bg-cobalt p-7 pb-12 text-white">
      <p className="font-mono text-lg">{meta.short}</p>
      <h1 className="font-display text-[clamp(2.6rem,11vw,4rem)] font-bold leading-[0.98] lg:text-[3.4rem]">{meta.title}</h1>
      <p className="max-w-md text-lg text-white/85">{meta.summary}</p>
      <p className="text-white/75">
        {meta.lessons.length} vídeos, unos {Math.max(1, Math.round(seconds / 60))} minutos, con una pregunta después de cada uno. Al final, un test de {testSize(meta)}.
      </p>
      <button type="button" className="btn mt-2 self-start bg-white px-7 text-ink" onClick={onStart}>
        <Play className="size-4 fill-current" aria-hidden /> {done > 0 ? 'Seguir' : 'Empezar'}
      </button>
    </div>
  )
}

function GateCard({ meta }: { meta: UnitMeta }) {
  const done = useProgress((s) => meta.lessons.filter((l) => s.lessons[l.id]?.done).length)
  const best = useProgress((s) => bestScore(s.attempts, meta.id))
  const next = nextUnit(meta.id)
  const left = meta.lessons.length - done
  return (
    <div className="flex h-full flex-col justify-center gap-5 bg-ink p-7">
      <ListChecks className="size-10 text-amber" aria-hidden />
      <h2 className="font-display text-4xl font-bold leading-none">Test de {meta.short}</h2>
      <p className="text-lg text-mute">
        {left === 0
          ? `Has respondido todas las preguntas de los vídeos. Ahora, ${testSize(meta)} preguntas sin ayuda y con la puntuación del examen: los fallos restan un tercio.`
          : `Te ${left === 1 ? 'queda 1 vídeo' : `quedan ${left} vídeos`} por responder en este tema. Puedes hacer el test ya o volver atrás y terminarlos.`}
      </p>
      {best !== null && <p className="text-mute">Tu mejor nota: <span className="font-semibold text-paper">{best.toFixed(1)}</span></p>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link to={`/temas/${meta.id}/test`} className="btn btn-amber">Hacer el test</Link>
        {next && <Link to={`/aprender/${next.id}`} className="btn btn-ghost">Siguiente tema: {next.short}</Link>}
      </div>
    </div>
  )
}

/** Toca repetir el test de un tema que ya examinaste: los huecos se alargan con cada intento. */
function RetestCard({ unit, score, days, onSkip }: { unit: UnitMeta; score: number; days: number; onSkip: () => void }) {
  return (
    <div className="flex h-full flex-col justify-center gap-5 bg-ink p-7">
      <RotateCcw className="size-10 text-amber" aria-hidden />
      <p className="text-sm font-medium text-mute">Repaso espaciado</p>
      <h2 className="font-display text-4xl font-bold leading-none">Toca repetir el test de {unit.short}</h2>
      <p className="text-lg text-mute">
        Lo hiciste {days <= 0 ? 'hoy' : days === 1 ? 'ayer' : `hace ${days} días`} y sacaste un <span className="font-semibold text-paper">{score.toFixed(1)}</span>. Repetirlo
        ahora, cuando ya has empezado a olvidarlo, es lo que lo fija para el examen. Son {testSize(unit)} preguntas, distintas siempre que se puede.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link to={`/temas/${unit.id}/test`} className="btn btn-amber">Hacer el test</Link>
        <button type="button" className="btn btn-ghost" onClick={onSkip}>Ahora no</button>
      </div>
    </div>
  )
}

/** Columna derecha del escritorio: en qué vídeo estás y cómo vas hoy. */
function UnitAside({ meta, onPick }: { meta: UnitMeta; onPick: (lessonId: string) => void }) {
  const lessons = useProgress((s) => s.lessons)
  const cursor = useProgress((s) => s.cursor[meta.id])
  const today = useProgress((s) => s.days[dayKey()]?.lessons ?? 0)
  const goal = useProgress((s) => s.settings.dailyGoal)
  return (
    <aside className="hidden w-[340px] shrink-0 flex-col gap-5 xl:flex">
      <div>
        <p className="font-mono text-sm text-mute">{meta.short}</p>
        <h2 className="font-display text-2xl font-bold leading-tight">{meta.title}</h2>
        <p className="mt-2 text-sm text-mute">Hoy llevas {today} de {goal} vídeos nuevos.</p>
      </div>
      <ol className="thin-scroll -mx-2 flex min-h-0 grow flex-col overflow-y-auto">
        {meta.lessons.map((lesson, i) => {
          const state = lessons[lesson.id]
          const current = cursor === videoKey(lesson.id) || cursor === `q:${lesson.id}-q`
          return (
            <li key={lesson.id}>
              <button
                type="button"
                onClick={() => onPick(lesson.id)}
                aria-current={current ? 'true' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-panel ${current ? 'bg-panel text-paper' : 'text-mute'}`}
              >
                <span className={`grid size-6 shrink-0 place-items-center rounded-full font-mono text-xs ${state?.done ? 'bg-ok text-ink' : current ? 'bg-amber text-ink' : 'bg-panel-hi'}`}>
                  {state?.done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : i + 1}
                </span>
                <span className="min-w-0 grow truncate">{lesson.title}</span>
                <span className="shrink-0 tabular-nums text-dim">{formatClock(lesson.seconds)}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-line pt-4 text-sm text-mute">
        <dt className="font-mono text-paper">↑ ↓</dt><dd>cambiar de tarjeta</dd>
        <dt className="font-mono text-paper">espacio</dt><dd>pausar el vídeo</dd>
        <dt className="font-mono text-paper">← →</dt><dd>escena anterior o siguiente</dd>
        <dt className="font-mono text-paper">1–5</dt><dd>elegir respuesta, Enter para comprobar</dd>
        <dt className="font-mono text-paper">G</dt><dd>guardar el vídeo</dd>
      </dl>
    </aside>
  )
}

/** Tema al que lleva «Aprender»: el último abierto o, si no hay, el primero que ya tiene vídeos. */
export function homeUnitId(): string | undefined {
  const current = useProgress.getState().currentUnit
  const meta = current ? unitMeta(current) : undefined
  return meta && unitOpen(meta) ? meta.id : catalog.units.find(unitOpen)?.id
}
