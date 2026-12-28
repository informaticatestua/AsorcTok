/**
 * Test de un tema (10 preguntas) y simulacro (20, 50 o 100 de todos los temas).
 * Se responde sin corrección, como en el examen; al terminar se ve la nota con
 * la penalización real y cada pregunta con su explicación.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { catalog, loadUnit, nextUnit, unitMeta, unitOpen } from '@/content/catalog'
import type { Question, Unit } from '@/content/types'
import { useProgress } from '@/state/progress'
import { Loading, Status } from '@/ui/Status'
import { QuestionView } from './QuestionView'
import { pickMock, pickUnitTest } from './pickQuestions'
import { examScore, grade, MASTERY_SCORE, PASS_SCORE, type Outcome } from './scoring'

const MOCK_SIZES = [20, 50, 100]

export function UnitTestPage() {
  const { unitId } = useParams()
  const meta = unitId ? unitMeta(unitId) : undefined
  const [questions, setQuestions] = useState<Question[]>()
  const [failed, setFailed] = useState(false)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (!meta) return
    let alive = true
    setQuestions(undefined)
    const states = useProgress.getState().questions
    // Temas anteriores en los que ya has respondido algo: de ahí salen las preguntas de arrastre.
    const studied = catalog.units.filter((u) => u.order < meta.order && u.questionIds.some((id) => states[id])).slice(-3)
    Promise.all([loadUnit(meta.id), ...studied.map((u) => loadUnit(u.id))]).then(
      ([unit, ...earlier]: Unit[]) => alive && setQuestions(pickUnitTest(unit, earlier, states)),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [meta, round])

  if (!meta) return <Status title="Ese tema no existe" />
  if (!unitOpen(meta)) return <Status title="Próximamente">El test de {meta.short} se abrirá cuando estén hechos sus vídeos.</Status>
  if (failed) return <Status title="Sin conexión">No se han podido cargar las preguntas.</Status>
  if (!questions) return <Loading />
  const next = nextUnit(meta.id)
  return (
    <TestRunner
      key={round}
      title={`Test de ${meta.short}`}
      attemptUnit={meta.id}
      questions={questions}
      exitTo={`/temas/${meta.id}`}
      onRetry={() => setRound((r) => r + 1)}
      nextLink={next ? { to: `/aprender/${next.id}`, label: `Siguiente tema: ${next.short}` } : undefined}
    />
  )
}

export function MockPage() {
  const [size, setSize] = useState<number>()
  const [questions, setQuestions] = useState<Question[]>()
  const [failed, setFailed] = useState(false)

  const start = (n: number) => {
    setSize(n)
    setQuestions(undefined)
    Promise.all(catalog.units.filter(unitOpen).map((u) => loadUnit(u.id))).then(
      (units) => setQuestions(pickMock(units, n, useProgress.getState().questions)),
      () => setFailed(true),
    )
  }

  if (failed) return <Status title="Sin conexión">No se han podido cargar las preguntas.</Status>
  if (size && !questions) return <Loading />
  if (questions) {
    return <TestRunner key={questions[0]?.id} title="Simulacro" attemptUnit="mock" questions={questions} exitTo="/repaso" onRetry={() => setQuestions(undefined)} />
  }
  return (
    <div className="mx-auto flex h-full max-w-xl flex-col justify-center gap-5 p-6">
      <h1 className="font-display text-4xl font-bold leading-none">Simulacro</h1>
      <p className="text-lg text-mute">
        Preguntas de todos los temas mezcladas, sin corrección hasta el final y con la puntuación del examen: acierto +1, fallo −1/3, en blanco 0.
      </p>
      <div className="flex flex-col gap-2">
        {MOCK_SIZES.map((n) => (
          <button key={n} type="button" className="btn btn-ghost justify-between" onClick={() => start(n)}>
            <span>{n} preguntas{n === 100 ? ', como el examen' : ''}</span>
            <span className="text-mute">unos {Math.round(n * 0.75)} min</span>
          </button>
        ))}
      </div>
      <Link to="/repaso" className="text-mute underline-offset-4 hover:underline">Volver al repaso</Link>
    </div>
  )
}

interface RunnerProps {
  title: string
  attemptUnit: string
  questions: Question[]
  exitTo: string
  onRetry: () => void
  nextLink?: { to: string; label: string }
}

function TestRunner({ title, attemptUnit, questions, exitTo, onRetry, nextLink }: RunnerProps) {
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<number[][]>(() => questions.map(() => []))
  const [result, setResult] = useState<{ outcomes: Outcome[]; score: number }>()
  const answer = useProgress((s) => s.answer)
  const addAttempt = useProgress((s) => s.addAttempt)

  const finish = () => {
    const outcomes = questions.map((q, i) => grade(q, answers[i]))
    const correct = outcomes.filter((o) => o === 'correct').length
    const wrong = outcomes.filter((o) => o === 'wrong').length
    const blank = outcomes.length - correct - wrong
    const score = examScore(correct, wrong, outcomes.length)
    // Lo dejado en blanco cuenta como «no lo sé» para el repaso: vuelve pronto.
    questions.forEach((q, i) => answer(q.id, outcomes[i] === 'correct'))
    addAttempt({ unit: attemptUnit, correct, wrong, blank, total: outcomes.length, score })
    setResult({ outcomes, score })
  }

  // Avisar antes de salir con el test a medias.
  const dirty = !result && answers.some((a) => a.length > 0)
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (result) return <TestResult title={title} questions={questions} answers={answers} result={result} onRetry={onRetry} exitTo={exitTo} nextLink={nextLink} />

  const question = questions[index]
  const last = index === questions.length - 1
  const answered = answers.filter((a) => a.length).length
  const exit = () => {
    if (!dirty || window.confirm('Si sales ahora se pierde este test. ¿Salir?')) navigate(exitTo)
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <button type="button" onClick={exit} aria-label="Salir del test" className="grid size-10 place-items-center rounded-full hover:bg-panel">
          <X className="size-5" aria-hidden />
        </button>
        <div className="min-w-0 grow">
          <p className="truncate text-sm font-medium">{title}</p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-panel-hi" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index + 1}>
            <div className="h-full rounded-full bg-amber transition-[width] duration-200" style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
          </div>
        </div>
        <p className="shrink-0 font-mono text-sm tabular-nums text-mute">{index + 1}/{questions.length}</p>
      </header>

      <div className="thin-scroll min-h-0 grow overflow-y-auto">
        <div className="mx-auto max-w-xl px-5 py-6">
          <QuestionView
            key={question.id}
            question={question}
            mode="exam"
            picked={answers[index]}
            onPick={(picked) => setAnswers((all) => all.map((a, i) => (i === index ? picked : a)))}
          />
          <p className="mt-4 text-sm text-mute">Si dudas entre todas, déjala en blanco: un fallo resta un tercio y en blanco no resta.</p>
        </div>
      </div>

      <footer className="flex items-center gap-2 border-t border-line px-4 py-3">
        <button type="button" className="btn btn-ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <ArrowLeft className="size-4" aria-hidden /> Anterior
        </button>
        <span className="grow text-center text-sm text-mute">{answered} respondidas</span>
        {last ? (
          <button type="button" className="btn btn-amber" onClick={finish}>Terminar y corregir</button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setIndex(index + 1)}>
            Siguiente <ArrowRight className="size-4" aria-hidden />
          </button>
        )}
      </footer>
    </div>
  )
}

interface ResultProps {
  title: string
  questions: Question[]
  answers: number[][]
  result: { outcomes: Outcome[]; score: number }
  onRetry: () => void
  exitTo: string
  nextLink?: { to: string; label: string }
}

function TestResult({ title, questions, answers, result, onRetry, exitTo, nextLink }: ResultProps) {
  const [open, setOpen] = useState<number | null>(null)
  const counts = useMemo(() => {
    const correct = result.outcomes.filter((o) => o === 'correct').length
    const wrong = result.outcomes.filter((o) => o === 'wrong').length
    return { correct, wrong, blank: result.outcomes.length - correct - wrong }
  }, [result])
  const verdict =
    result.score >= MASTERY_SCORE
      ? 'Tema dominado. Lo que has fallado volverá en el repaso.'
      : result.score >= PASS_SCORE
        ? 'Aprobado, pero justo. Repasa los fallos y repite el test otro día.'
        : 'Todavía no. Mira las explicaciones, vuelve a los vídeos que te han fallado y repite.'

  return (
    <div className="thin-scroll h-full overflow-y-auto">
      <div className="mx-auto flex max-w-xl flex-col gap-6 px-5 py-8">
        <div>
          <p className="text-mute">{title}</p>
          <p className={`font-display text-[5.5rem] font-bold leading-none tabular-nums ${result.score >= MASTERY_SCORE ? 'text-ok' : result.score >= PASS_SCORE ? 'text-amber' : 'text-ko'}`}>
            {result.score.toFixed(1)}
          </p>
          <p className="mt-2 text-lg">{verdict}</p>
          <p className="mt-2 text-mute">
            {counts.correct} aciertos, {counts.wrong} fallos y {counts.blank} en blanco. Nota con la regla del examen: los fallos restan un tercio.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          {nextLink && result.score >= PASS_SCORE && <Link to={nextLink.to} className="btn btn-amber">{nextLink.label}</Link>}
          <button type="button" className={`btn ${nextLink && result.score >= PASS_SCORE ? 'btn-ghost' : 'btn-amber'}`} onClick={onRetry}>Repetir con otras preguntas</button>
          <Link to={exitTo} className="btn btn-ghost">Salir</Link>
        </div>

        <ol className="flex flex-col gap-2">
          {questions.map((q, i) => {
            const outcome = result.outcomes[i]
            const isOpen = open === i
            return (
              <li key={q.id} className="rounded-xl border border-line">
                <button type="button" className="flex w-full items-start gap-3 p-3 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                  <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full font-mono text-xs font-semibold text-ink ${outcome === 'correct' ? 'bg-ok' : outcome === 'wrong' ? 'bg-ko' : 'bg-dim'}`}>
                    {i + 1}
                  </span>
                  <span className={`min-w-0 grow text-[0.95rem] ${isOpen ? '' : 'line-clamp-2'}`}>{q.q.replace(/[`*]/g, '')}</span>
                  <span className="shrink-0 text-sm text-mute">{outcome === 'correct' ? 'bien' : outcome === 'wrong' ? 'mal' : 'en blanco'}</span>
                </button>
                {isOpen && (
                  <div className="border-t border-line p-3">
                    <QuestionView question={q} mode="practice" active={false} reveal={answers[i]} />
                    {q.lesson && (
                      <Link to={`/ver/${q.lesson}`} className="mt-3 inline-block text-sm text-cyan underline-offset-4 hover:underline">Ver el vídeo que lo explica</Link>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
