/**
 * Pinta una escena de un vídeo. Cada tipo de visual es una función pequeña que recibe
 * cuántos pasos («beats») están ya a la vista; el reloj lo lleva `LessonPlayer`.
 * Que todo dependa solo del tiempo permite pausar, rebobinar y saltar sin estados raros.
 */
import { TriangleAlert, Check, FileText, ChevronRight } from 'lucide-react'
import type { Visual } from '@/content/types'
import { beatAt, beatsOf } from '@/content/timeline'
import { Rich } from '@/lib/rich'

interface Beat {
  /** Pasos ya descubiertos (1…n). */
  shown: number
  /** Avance del último paso descubierto, de 0 a 1. */
  within: number
}

const on = (beat: Beat, step: number) => (beat.shown >= step ? 'true' : 'false')

export function SceneView({ visual, p }: { visual: Visual; p: number }) {
  const beat = beatAt(p, beatsOf(visual))
  switch (visual.type) {
    case 'hook':
      return <Hook v={visual} p={p} />
    case 'terminal':
      return <Terminal v={visual} beat={beat} />
    case 'anatomy':
      return <Anatomy v={visual} beat={beat} />
    case 'flow':
      return <Flow v={visual} beat={beat} />
    case 'compare':
      return <Compare v={visual} beat={beat} />
    case 'file':
      return <ConfigFile v={visual} beat={beat} />
    case 'list':
      return <List v={visual} beat={beat} />
    case 'fact':
      return <Fact v={visual} beat={beat} />
    case 'table':
      return <Table v={visual} beat={beat} />
    case 'trap':
      return <Trap v={visual} beat={beat} />
    case 'recap':
      return <Recap v={visual} beat={beat} />
  }
}

type Of<T extends Visual['type']> = { v: Extract<Visual, { type: T }>; beat: Beat }

/**
 * Parte un texto en palabras para que entren una a una. Un tramo de `código` o de
 * **negrita** no se rompe aunque lleve espacios, y la puntuación pegada se queda con su palabra.
 */
function words(text: string): string[] {
  return text.match(/(?:`[^`]*`|\*\*[^*]*\*\*|[^\s`*]+)+/g) ?? [text]
}

function Hook({ v, p }: { v: Extract<Visual, { type: 'hook' }>; p: number }) {
  const size = v.text.length > 52 ? '11cqw' : v.text.length > 34 ? '13cqw' : '15.5cqw'
  const parts = words(v.text)
  // El gancho entra palabra a palabra durante la primera mitad de la escena.
  const shown = Math.ceil(Math.min(1, p / 0.45 + 0.12) * parts.length)
  return (
    <div className="scene scene-hook on-cobalt">
      <p className="s-display text-white" style={{ fontSize: size }}>
        {parts.map((part, i) => (
          <span key={i} className="rv inline-block" data-on={i < shown ? 'true' : 'false'}>
            <Rich text={part} />
            {i < parts.length - 1 && '\u00a0'}
          </span>
        ))}
      </p>
      {v.sub && (
        <p className="rv text-white/85" data-on={p > 0.55 ? 'true' : 'false'} style={{ fontSize: '5.2cqw', lineHeight: 1.3 }}>
          <Rich text={v.sub} />
        </p>
      )}
    </div>
  )
}

function Terminal({ v, beat }: Of<'terminal'>) {
  return (
    <div className="scene">
      <div className="term">
        <div className="term-bar">
          <span className="flex gap-[1.2cqw]" aria-hidden>
            <i className="block size-[2cqw] rounded-full bg-ko/80" />
            <i className="block size-[2cqw] rounded-full bg-amber/80" />
            <i className="block size-[2cqw] rounded-full bg-ok/80" />
          </span>
          <span className="s-mono truncate">{v.title ?? 'terminal'}</span>
        </div>
        <div className="term-body s-mono">
          {v.lines.map((line, i) => {
            const step = i + 1
            if (beat.shown < step) return null
            const typing = beat.shown === step
            if ('cmd' in line) {
              // El comando se «teclea»: se van descubriendo caracteres mientras dura su paso.
              const chars = typing ? Math.ceil(line.cmd.length * Math.min(1, beat.within / 0.55)) : line.cmd.length
              return (
                <div key={i} className="term-line text-paper">
                  <span className={line.root ? 'text-ko' : 'text-ok'}>{line.root ? '# ' : '$ '}</span>
                  {line.cmd.slice(0, chars)}
                  {typing && <span className="caret" aria-hidden />}
                </div>
              )
            }
            if ('out' in line) {
              return (
                <div key={i} className="term-line text-mute" style={{ paddingLeft: 0, textIndent: 0 }}>
                  {line.out}
                </div>
              )
            }
            return (
              <div key={i} className="mt-[1cqw] font-sans text-amber" style={{ fontSize: '0.98em' }}>
                <Rich text={line.note} />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/** Trocea el comando en trozos, marcando cuáles corresponden a una parte explicada. */
function splitCommand(command: string, tokens: string[]): { text: string; part: number }[] {
  const marks: { start: number; end: number; part: number }[] = []
  let from = 0
  tokens.forEach((token, part) => {
    let at = command.indexOf(token, from)
    if (at < 0) at = command.indexOf(token)
    if (at < 0 || marks.some((m) => at < m.end && at + token.length > m.start)) return
    marks.push({ start: at, end: at + token.length, part })
    from = at + token.length
  })
  marks.sort((a, b) => a.start - b.start)
  const out: { text: string; part: number }[] = []
  let cursor = 0
  for (const m of marks) {
    if (m.start > cursor) out.push({ text: command.slice(cursor, m.start), part: -1 })
    out.push({ text: command.slice(m.start, m.end), part: m.part })
    cursor = m.end
  }
  if (cursor < command.length) out.push({ text: command.slice(cursor), part: -1 })
  return out
}

function Anatomy({ v, beat }: Of<'anatomy'>) {
  const active = beat.shown - 2 // el primer paso enseña el comando entero
  const pieces = splitCommand(v.command, v.parts.map((p) => p.token))
  const size = v.command.length > 30 ? '5cqw' : v.command.length > 20 ? '6.4cqw' : '8cqw'
  return (
    <div className="scene">
      <p className="font-mono font-semibold leading-[1.45] text-paper" style={{ fontSize: size, overflowWrap: 'anywhere' }}>
        <span className="text-ok">$ </span>
        {pieces.map((piece, i) =>
          piece.part < 0 ? (
            <span key={i} className="whitespace-pre-wrap">{piece.text}</span>
          ) : (
            <span key={i} className="hl" data-on={piece.part === active ? 'true' : 'false'} data-past={piece.part < active ? 'true' : 'false'}>
              {piece.text}
            </span>
          ),
        )}
      </p>
      <ul className="flex flex-col gap-[2.6cqw]">
        {v.parts.map((part, i) => (
          <li key={i} className="rv flex items-baseline gap-[2.5cqw]" data-on={on(beat, i + 2)}>
            <code className={`s-mono shrink-0 rounded-[1cqw] px-[1.6cqw] py-[0.4cqw] font-semibold ${i === active ? 'bg-amber text-ink' : 'bg-panel-hi text-amber'}`}>
              {part.token}
            </code>
            <span className={i === active ? 'text-paper' : 'text-mute'}>
              <Rich text={part.label} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Flow({ v, beat }: Of<'flow'>) {
  return (
    <div className="scene">
      {v.title && <p className="s-title">{v.title}</p>}
      <ol className="flex flex-col">
        {v.steps.map((step, i) => {
          const current = beat.shown === i + 1
          return (
            <li key={i} className="rv flex gap-[3.5cqw]" data-on={on(beat, i + 1)}>
              <div className="flex flex-col items-center">
                <span
                  className={`grid size-[8cqw] shrink-0 place-items-center rounded-full font-mono font-semibold transition-colors ${current ? 'bg-amber text-ink' : 'bg-panel-hi text-mute'}`}
                  style={{ fontSize: '3.6cqw' }}
                >
                  {i + 1}
                </span>
                {i < v.steps.length - 1 && <span className="w-px grow bg-line" style={{ minHeight: '3.5cqw' }} />}
              </div>
              <div className="pb-[3.5cqw] pt-[0.8cqw]">
                <p className={`font-semibold leading-tight ${current ? 'text-paper' : 'text-paper/80'}`} style={{ fontSize: '1.12em' }}>
                  {step.label}
                </p>
                {step.sub && (
                  <p className="mt-[0.6cqw] text-mute" style={{ fontSize: '0.9em' }}>
                    <Rich text={step.sub} />
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Compare({ v, beat }: Of<'compare'>) {
  const side = (s: typeof v.left, step: number, tone: string) => (
    <div className={`rv rounded-[3cqw] border p-[4cqw] ${tone}`} data-on={on(beat, step)}>
      <p className="s-display" style={{ fontSize: '7cqw' }}>
        {s.title}
      </p>
      <ul className="mt-[2cqw] flex flex-col gap-[1.4cqw]">
        {s.points.map((point, i) => (
          <li key={i} className="flex gap-[2cqw]">
            <ChevronRight className="mt-[0.25em] size-[1em] shrink-0 opacity-60" aria-hidden />
            <span>
              <Rich text={point} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
  return (
    <div className="scene" style={{ gap: '3cqw' }}>
      {side(v.left, 1, 'border-line bg-panel')}
      {side(v.right, 2, 'border-cobalt-hi bg-cobalt/25')}
      {v.verdict && (
        <p className="rv font-semibold text-amber" data-on={on(beat, 3)}>
          <Rich text={v.verdict} />
        </p>
      )}
    </div>
  )
}

function ConfigFile({ v, beat }: Of<'file'>) {
  const marked = new Set(v.highlight ?? [])
  const highlightStep = 2
  const noteStep = 1 + (marked.size ? 1 : 0) + 1
  return (
    <div className="scene">
      <div className="term">
        <div className="term-bar">
          <FileText className="size-[3.6cqw] shrink-0" aria-hidden />
          <span className="s-mono truncate text-paper">{v.path}</span>
        </div>
        <div className="s-mono py-[2.5cqw]">
          {v.lines.map((line, i) => {
            const lit = marked.has(i) && beat.shown >= highlightStep
            return (
              <div
                key={i}
                className={`flex gap-[2.5cqw] border-l-[0.8cqw] px-[2.5cqw] py-[0.5cqw] transition-colors duration-300 ${lit ? 'border-amber bg-amber/15 text-paper' : 'border-transparent text-mute'}`}
              >
                <span className="w-[1.2em] shrink-0 select-none text-right text-dim">{i + 1}</span>
                <span className="whitespace-pre-wrap" style={{ overflowWrap: 'anywhere' }}>
                  {line || ' '}
                </span>
              </div>
            )
          })}
        </div>
      </div>
      {v.note && (
        <p className="rv text-amber" data-on={on(beat, noteStep)}>
          <Rich text={v.note} />
        </p>
      )}
    </div>
  )
}

function List({ v, beat }: Of<'list'>) {
  return (
    <div className="scene">
      {v.title && <p className="s-title">{v.title}</p>}
      <ul className="flex flex-col gap-[3cqw]">
        {v.items.map((item, i) => (
          <li key={i} className="rv flex gap-[3cqw]" data-on={on(beat, i + 1)}>
            <span className={`mt-[0.5em] block size-[2.4cqw] shrink-0 transition-colors duration-300 ${beat.shown === i + 1 ? 'bg-amber' : 'bg-line'}`} aria-hidden />
            <span className={`transition-colors duration-300 ${beat.shown === i + 1 ? 'text-paper' : 'text-paper/70'}`} style={{ fontSize: '1.08em' }}>
              <Rich text={item} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Fact({ v, beat }: Of<'fact'>) {
  const size = v.big.length > 8 ? '17cqw' : v.big.length > 5 ? '22cqw' : '30cqw'
  return (
    <div className="scene" style={{ gap: '2cqw' }}>
      <p className="s-display text-amber" style={{ fontSize: size, overflowWrap: 'anywhere' }}>
        {v.big}
      </p>
      <p className="rv font-semibold" data-on={on(beat, 2)} style={{ fontSize: '1.3em', lineHeight: 1.25 }}>
        <Rich text={v.label} />
      </p>
      {v.sub && (
        <p className="rv text-mute" data-on={on(beat, 3)}>
          <Rich text={v.sub} />
        </p>
      )}
    </div>
  )
}

function Table({ v, beat }: Of<'table'>) {
  const highlightStep = v.rows.length + 1
  return (
    <div className="scene">
      {v.title && <p className="s-title">{v.title}</p>}
      <table className="w-full border-collapse" style={{ fontSize: v.headers.length > 3 ? '0.78em' : '0.9em' }}>
        <thead>
          <tr>
            {v.headers.map((h, i) => (
              <th key={i} className="border-b border-line pb-[1.6cqw] pr-[2cqw] text-left font-medium text-dim">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {v.rows.map((row, r) => {
            const lit = v.highlightRow === r && beat.shown >= highlightStep
            return (
              <tr key={r} className="rv" data-on={on(beat, r + 1)} style={{ display: 'table-row' }}>
                {row.map((cell, c) => (
                  <td
                    key={c}
                    className={`border-b border-line/60 py-[1.8cqw] pr-[2cqw] align-top transition-colors duration-300 ${lit ? 'bg-amber/15 text-amber' : c === 0 ? 'font-semibold text-paper' : 'text-mute'}`}
                  >
                    <Rich text={cell} />
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Trap({ v, beat }: Of<'trap'>) {
  return (
    <div className="scene scene-trap">
      <p className="flex items-center gap-[2cqw] font-semibold text-ko">
        <TriangleAlert className="size-[5cqw]" aria-hidden />
        Trampa de examen
      </p>
      <p className="s-display" style={{ fontSize: v.text.length > 70 ? '7cqw' : '8.4cqw', lineHeight: 1.1 }}>
        <Rich text={v.text} />
      </p>
      <p className="rv text-paper/85" data-on={on(beat, 2)}>
        <Rich text={v.why} />
      </p>
    </div>
  )
}

function Recap({ v, beat }: Of<'recap'>) {
  return (
    <div className="scene">
      <p className="s-title">Te llevas</p>
      <ul className="flex flex-col gap-[3.4cqw]">
        {v.points.map((point, i) => (
          <li key={i} className="rv flex gap-[3cqw]" data-on={on(beat, i + 1)}>
            <span className="mt-[0.15em] grid size-[5.4cqw] shrink-0 place-items-center rounded-full bg-ok text-ink">
              <Check className="size-[3.6cqw]" strokeWidth={3} aria-hidden />
            </span>
            <span className="font-medium" style={{ fontSize: '1.1em' }}>
              <Rich text={point} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
