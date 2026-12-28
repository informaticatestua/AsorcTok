/** Temas: el temario entero por bloques, con lo que llevas de cada uno. */
import { Link } from 'react-router-dom'
import { ChevronRight, Lock } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { BLOCKS, catalog, EXAM_DATE, unitOpen } from '@/content/catalog'
import type { UnitMeta } from '@/content/types'
import { bestScore, useProgress } from '@/state/progress'
import { daysUntil } from '@/lib/time'
import { unitStats } from './unitStats'

export function TopicsPage() {
  const days = daysUntil(EXAM_DATE)
  return (
    <div className="thin-scroll h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-8">
        <h1 className="font-display text-4xl font-bold leading-none">Temas</h1>
        <p className="mt-2 text-mute">
          {catalog.totals.lessons} vídeos y {catalog.totals.questions} preguntas en {catalog.totals.units} temas.
          {catalog.totals.units < catalog.units.length && ' El resto del temario se irá abriendo según estén sus vídeos.'}
          {days > 0 && ` Faltan ${days} días para el examen.`}
        </p>
        {BLOCKS.map((block) => {
          const units = catalog.units.filter((u) => u.block === block.id)
          if (!units.length) return null
          return (
            <section key={block.id} className="mt-8">
              <h2 className="mb-1 text-sm font-medium text-mute">{block.title}</h2>
              <ul className="divide-y divide-line/70 border-y border-line/70">
                {units.map((unit) => (
                  <li key={unit.id}>
                    <UnitRow unit={unit} />
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function UnitRow({ unit }: { unit: UnitMeta }) {
  const stats = useProgress(useShallow((s) => unitStats(unit, s.lessons, s.questions)))
  const best = useProgress((s) => bestScore(s.attempts, unit.id))
  if (!unitOpen(unit)) {
    return (
      <div className="flex items-center gap-4 py-3.5 text-dim" aria-disabled="true">
        <span className="w-14 shrink-0 font-mono text-sm">{unit.short}</span>
        <span className="min-w-0 grow">
          <span className="block font-semibold leading-snug text-mute">{unit.title}</span>
          <span className="mt-1 block text-sm">Próximamente · {unit.soon.length} vídeos</span>
        </span>
        <Lock className="size-4 shrink-0" aria-label="Bloqueado" />
      </div>
    )
  }
  return (
    <Link to={`/temas/${unit.id}`} className="group flex items-center gap-4 py-3.5">
      <span className="w-14 shrink-0 font-mono text-sm text-amber">{unit.short}</span>
      <span className="min-w-0 grow">
        <span className="block font-semibold leading-snug group-hover:text-cobalt-hi">{unit.title}</span>
        <span className="mt-1.5 flex items-center gap-3 text-sm text-mute">
          <span className="h-1 w-24 shrink-0 overflow-hidden rounded-full bg-panel-hi" aria-hidden>
            <span className="block h-full rounded-full bg-ok" style={{ width: `${(stats.done / stats.total) * 100}%` }} />
          </span>
          <span className="tabular-nums">{stats.done}/{stats.total} vídeos</span>
          {unit.soon.length > 0 && <span>· {unit.soon.length} próximamente</span>}
          {best !== null && <span className="tabular-nums">test {best.toFixed(1)}</span>}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-dim" aria-hidden />
    </Link>
  )
}
