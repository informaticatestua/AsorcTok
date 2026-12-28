/** Un tema por dentro: sus vídeos, cómo vas y el test. */
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, Check, Flame, Lock, Play } from 'lucide-react'
import { unitMeta, unitOpen } from '@/content/catalog'
import { bestScore, useProgress } from '@/state/progress'
import { formatClock } from '@/lib/time'
import { Status } from '@/ui/Status'
import { unitStats } from './unitStats'

export function UnitPage() {
  const { unitId } = useParams()
  const meta = unitId ? unitMeta(unitId) : undefined
  const lessons = useProgress((s) => s.lessons)
  const questions = useProgress((s) => s.questions)
  const attempts = useProgress((s) => s.attempts)
  if (!meta) return <Status title="Ese tema no existe" />

  const stats = unitStats(meta, lessons, questions)
  const best = bestScore(attempts, meta.id)
  const tries = attempts.filter((a) => a.unit === meta.id).length
  const started = stats.done > 0 || meta.lessons.some((l) => lessons[l.id]?.views)

  return (
    <div className="thin-scroll h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-6">
        <Link to="/temas" className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-paper">
          <ArrowLeft className="size-4" aria-hidden /> Temas
        </Link>
        <p className="mt-5 font-mono text-amber">{meta.short}</p>
        <h1 className="font-display text-4xl font-bold leading-none">{meta.title}</h1>
        <p className="mt-3 text-lg text-mute">{meta.summary}</p>

        {!unitOpen(meta) && (
          <p className="mt-5 flex items-center gap-2 rounded-xl border border-line bg-panel/60 px-4 py-3 text-mute">
            <Lock className="size-4 shrink-0" aria-hidden /> Próximamente: los vídeos de este tema todavía no están hechos.
          </p>
        )}
        <div className={`mt-5 flex-col gap-2 sm:flex-row ${unitOpen(meta) ? 'flex' : 'hidden'}`}>
          <Link to={`/aprender/${meta.id}`} className="btn btn-amber">
            <Play className="size-4 fill-current" aria-hidden /> {started ? 'Seguir por donde ibas' : 'Empezar el tema'}
          </Link>
          <Link to={`/temas/${meta.id}/test`} className="btn btn-ghost">
            Hacer el test{best !== null ? ` (mejor nota ${best.toFixed(1)})` : ''}
          </Link>
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-4 border-y border-line/70 py-4">
          <Stat label="Vídeos hechos" value={`${stats.done}/${stats.total}`} />
          <Stat label="Preguntas que dominas" value={`${stats.mastered}/${stats.questions}`} />
          <Stat label="Tests hechos" value={String(tries)} />
        </dl>
        <p className="mt-2 text-sm text-dim">Una pregunta cuenta como dominada cuando la aciertas otra vez días después, no al verla por primera vez.</p>

        <h2 className="mb-1 mt-8 text-sm font-medium text-mute">Vídeos</h2>
        <ol className="divide-y divide-line/70 border-y border-line/70">
          {meta.lessons.map((lesson, i) => {
            const state = lessons[lesson.id]
            return (
              <li key={lesson.id}>
                <Link to={`/ver/${lesson.id}`} className="group flex items-center gap-3 py-3">
                  <span className={`grid size-7 shrink-0 place-items-center rounded-full font-mono text-xs ${state?.done ? 'bg-ok text-ink' : 'bg-panel-hi text-mute'}`}>
                    {state?.done ? <Check className="size-4" strokeWidth={3} aria-hidden /> : i + 1}
                  </span>
                  <span className="min-w-0 grow truncate group-hover:text-cobalt-hi">{lesson.title}</span>
                  {lesson.exam === 3 && (
                    <span className="flex shrink-0 items-center gap-1 text-sm text-amber" title="Probabilidad alta de examen">
                      <Flame className="size-4" aria-hidden /> <span className="hidden sm:inline">cae mucho</span>
                    </span>
                  )}
                  {state?.saved ? <Bookmark className="size-4 shrink-0 fill-amber text-amber" aria-label="Guardado" /> : null}
                  <span className="shrink-0 font-mono text-sm tabular-nums text-dim">{formatClock(lesson.seconds)}</span>
                </Link>
              </li>
            )
          })}
          {meta.soon.map((lesson) => (
            <li key={lesson.id} className="flex items-center gap-3 py-3 text-dim" aria-disabled="true">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-panel-hi">
                <Lock className="size-3.5" aria-hidden />
              </span>
              <span className="min-w-0 grow truncate">{lesson.title}</span>
              <span className="shrink-0 text-sm">Próximamente</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dd className="font-display text-2xl font-bold tabular-nums">{value}</dd>
      <dt className="text-sm text-mute">{label}</dt>
    </div>
  )
}
