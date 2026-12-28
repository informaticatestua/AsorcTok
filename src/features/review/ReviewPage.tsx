/** Repaso: lo que toca hoy, los vídeos guardados y el historial. */
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, History } from 'lucide-react'
import { catalog, openDueIds } from '@/content/catalog'
import { relativeDay } from '@/lib/time'
import { useProgress } from '@/state/progress'

export const SESSION_SIZE = 20

const lessonIndex = new Map(catalog.units.flatMap((u) => u.lessons.map((l) => [l.id, { ...l, unit: u }] as const)))

export function ReviewPage() {
  const questions = useProgress((s) => s.questions)
  const lessons = useProgress((s) => s.lessons)
  const [tab, setTab] = useState<'saved' | 'history'>('saved')

  const due = useMemo(() => openDueIds(questions), [questions])
  const failed = due.filter((id) => !questions[id].last).length
  const nextDue = useMemo(() => {
    const later = Object.values(questions).map((q) => q.due).filter((d) => d > Date.now())
    return later.length ? Math.min(...later) : null
  }, [questions])

  const saved = Object.entries(lessons).filter(([id, l]) => l.saved && lessonIndex.has(id)).sort(([, a], [, b]) => b.saved - a.saved)
  const history = Object.entries(lessons).filter(([id, l]) => l.views > 0 && lessonIndex.has(id)).sort(([, a], [, b]) => b.last - a.last)
  const list = tab === 'saved' ? saved : history

  return (
    <div className="thin-scroll h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-8">
        <h1 className="font-display text-4xl font-bold leading-none">Repaso</h1>

        <section className="mt-6 rounded-2xl bg-panel p-5">
          {due.length > 0 ? (
            <>
              <p className="font-display text-5xl font-bold leading-none tabular-nums text-amber">{due.length}</p>
              <p className="mt-1 text-lg">{due.length === 1 ? 'pregunta te toca ahora' : 'preguntas te tocan ahora'}</p>
              <p className="mt-1 text-mute">
                {failed > 0 ? `${failed} ${failed === 1 ? 'es un fallo reciente' : 'son fallos recientes'}; el resto, cosas que acertaste hace días y conviene volver a sacar de memoria.` : 'Son cosas que acertaste hace días: volver a sacarlas de memoria ahora es lo que las fija.'}
              </p>
              <Link to="/repaso/sesion" className="btn btn-amber mt-4">
                Repasar {Math.min(due.length, SESSION_SIZE)} ahora
              </Link>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold">Nada pendiente</p>
              <p className="mt-1 text-mute">
                {Object.keys(questions).length === 0
                  ? 'Cada pregunta que respondas volverá aquí cuando toque repasarla: a los minutos si la fallas, a los días si la aciertas.'
                  : nextDue
                    ? `La siguiente vuelve ${relativeNext(nextDue)}. No hace falta adelantarla: el hueco es parte del método.`
                    : 'Las preguntas vuelven solas cuando toca.'}
              </p>
            </>
          )}
        </section>

        <Link to="/simulacro" className="mt-3 flex items-center justify-between rounded-2xl border border-line p-5 hover:border-cobalt-hi">
          <span>
            <span className="block font-semibold">Simulacro de examen</span>
            <span className="text-mute">Todos los temas mezclados, con los fallos restando un tercio.</span>
          </span>
        </Link>

        <div className="mt-8 flex gap-1 border-b border-line" role="tablist">
          <Tab selected={tab === 'saved'} onClick={() => setTab('saved')}><Bookmark className="size-4" aria-hidden /> Guardados ({saved.length})</Tab>
          <Tab selected={tab === 'history'} onClick={() => setTab('history')}><History className="size-4" aria-hidden /> Historial ({history.length})</Tab>
        </div>

        {list.length === 0 ? (
          <p className="py-8 text-mute">
            {tab === 'saved' ? 'Guarda un vídeo con el marcador mientras lo ves y lo tendrás aquí para repasarlo.' : 'Aquí aparecerán los vídeos que vayas viendo, del más reciente al más antiguo.'}
          </p>
        ) : (
          <ul className="divide-y divide-line/70">
            {list.map(([id, state]) => {
              const lesson = lessonIndex.get(id)!
              return (
                <li key={id}>
                  <Link to={`/ver/${id}`} className="group flex items-center gap-4 py-3">
                    <span className="w-14 shrink-0 font-mono text-sm text-amber">{lesson.unit.short}</span>
                    <span className="min-w-0 grow truncate group-hover:text-cobalt-hi">{lesson.title}</span>
                    <span className="shrink-0 text-sm text-dim">{relativeDay(tab === 'saved' ? state.saved : state.last)}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

function relativeNext(ts: number): string {
  const minutes = Math.round((ts - Date.now()) / 60_000)
  if (minutes < 60) return `en ${Math.max(1, minutes)} min`
  if (minutes < 60 * 24) return `en ${Math.round(minutes / 60)} h`
  const days = Math.round(minutes / (60 * 24))
  return days === 1 ? 'mañana' : `en ${days} días`
}

function Tab({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium ${selected ? 'border-amber text-paper' : 'border-transparent text-mute hover:text-paper'}`}
    >
      {children}
    </button>
  )
}
