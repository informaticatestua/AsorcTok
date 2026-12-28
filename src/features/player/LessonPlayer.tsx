/**
 * Un vídeo: escenas animadas + voz + subtítulos, con los controles encima.
 * Tocar pausa; los segmentos de arriba saltan de escena; el carril de la derecha
 * guarda, repite y silencia.
 */
import { useEffect, useMemo, useRef } from 'react'
import { Bookmark, Captions as CaptionsIcon, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import type { Lesson } from '@/content/types'
import { audioManifest, videoManifest } from '@/content/catalog'
import { buildTimeline, locate } from '@/content/timeline'
import { useProgress } from '@/state/progress'
import { SceneView } from './SceneView'
import { Captions } from './Captions'
import { useLessonClock } from './useLessonClock'
import { ReelPlayer } from './ReelPlayer'

export interface PlayerProps {
  lesson: Lesson
  /** «Cap. 3 · Dominar el kernel» */
  context: string
  /** «4 de 11» */
  position?: string
  active: boolean
  /** Se llama cuando el vídeo llega al final. */
  onEnded?: () => void
  /** Qué hace el botón principal al terminar («Responder», «Siguiente»…). */
  nextLabel?: string
  onNext?: () => void
}

/** El vídeo de una lección: el reel del kit si ya está hecho; si no, las escenas animadas. */
export function LessonPlayer(props: PlayerProps) {
  const video = videoManifest[props.lesson.id]
  return video ? <ReelPlayer {...props} video={video} /> : <ScenePlayer {...props} />
}

function ScenePlayer({ lesson, context, position, active, onEnded, nextLabel = 'Responder', onNext }: PlayerProps) {
  const audio = audioManifest[lesson.id]
  const timeline = useMemo(() => buildTimeline(lesson, audio), [lesson, audio])
  const sound = useProgress((s) => s.settings.sound)
  const captions = useProgress((s) => s.settings.captions)
  const saved = useProgress((s) => !!s.lessons[lesson.id]?.saved)
  const setSetting = useProgress((s) => s.setSetting)
  const toggleSaved = useProgress((s) => s.toggleSaved)
  const lessonSeen = useProgress((s) => s.lessonSeen)

  const counted = useRef(false)
  const clock = useLessonClock({
    total: timeline.total,
    src: audio?.src,
    active,
    muted: !sound,
    onEnd: () => {
      if (!counted.current) {
        counted.current = true
        lessonSeen(lesson.id)
      }
      onEnded?.()
    },
  })
  useEffect(() => {
    if (active) counted.current = false
  }, [active])

  const head = locate(timeline, clock.t)
  const scene = lesson.scenes[head.scene]

  // Atajos de teclado, solo para el vídeo que está en pantalla.
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as HTMLElement).closest('input,textarea,select')) return
      const key = e.key.toLowerCase()
      if (key === ' ' || key === 'k') {
        e.preventDefault()
        clock.toggle()
      } else if (key === 'arrowright') {
        const next = timeline.scenes[head.scene + 1]
        if (next) clock.seek(next.start)
      } else if (key === 'arrowleft') {
        const current = timeline.scenes[head.scene]
        const back = clock.t - current.start > 1 ? current : (timeline.scenes[head.scene - 1] ?? current)
        clock.seek(back.start)
      } else if (key === 'r') {
        clock.restart()
      } else if (key === 'm') {
        setSetting('sound', !sound)
      } else if (key === 'g') {
        toggleSaved(lesson.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const onStageTap = () => {
    // Si el navegador había silenciado la voz, el primer toque solo la activa.
    if (clock.soundBlocked && sound) return clock.unblockSound()
    if (clock.ended) clock.restart()
    else clock.toggle()
  }

  return (
    <div className="stage">
      {/* Para lectores de pantalla: la narración completa del vídeo. */}
      <p className="sr-only">{lesson.scenes.map((s) => s.say).join(' ')}</p>
      <button type="button" className="absolute inset-0 block w-full cursor-default text-left" onClick={onStageTap} aria-label={clock.playing ? 'Pausar el vídeo' : 'Reproducir el vídeo'}>
        <span aria-hidden className="contents" translate="no">
          <SceneView key={head.scene} visual={scene.visual} p={head.p} />
        </span>
      </button>

      {captions && !clock.ended && <Captions key={head.scene} say={scene.say} p={head.p} />}

      {/* Cabecera: progreso por escenas y de qué tema es el vídeo. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-ink-deep/85 to-transparent px-[4cqw] pb-[8cqw] pt-[3.5cqw]">
        <div className="pointer-events-auto flex gap-[1cqw]" role="group" aria-label="Escenas del vídeo">
          {timeline.scenes.map((s, i) => {
            const fill = i < head.scene ? 1 : i === head.scene ? head.p : 0
            return (
              <button key={i} type="button" onClick={() => clock.seek(s.start)} className="h-5 grow py-2" aria-label={`Ir a la escena ${i + 1}`}>
                <span className="block h-[3px] overflow-hidden rounded-full bg-white/25">
                  <span className="block h-full origin-left rounded-full bg-white" style={{ transform: `scaleX(${fill})` }} />
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-[1cqw] flex items-baseline justify-between gap-3 text-[13px] text-white/80">
          <span className="truncate font-medium">{context}</span>
          {position && <span className="shrink-0 tabular-nums text-white/60">{position}</span>}
        </div>
        <p className="mt-0.5 truncate text-[15px] font-semibold text-white">{lesson.title}</p>
      </div>

      {!clock.playing && !clock.ended && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="grid size-16 place-items-center rounded-full bg-ink-deep/70 backdrop-blur-sm">
            <Play className="size-7 translate-x-0.5 fill-white text-white" aria-hidden />
          </span>
        </div>
      )}

      {clock.soundBlocked && sound && clock.playing && (
        <button type="button" onClick={clock.unblockSound} className="absolute left-1/2 top-[26cqw] flex -translate-x-1/2 items-center gap-2 rounded-full bg-amber px-4 py-2 text-sm font-semibold text-ink">
          <Volume2 className="size-4" aria-hidden /> Toca para oír la voz
        </button>
      )}

      {/* Carril de acciones */}
      <div className={`absolute bottom-[8cqw] right-[2.5cqw] flex-col items-center gap-1 ${clock.ended ? 'hidden' : 'flex'}`}>
        <RailButton label={saved ? 'Quitar de guardados' : 'Guardar para repasar'} onClick={() => toggleSaved(lesson.id)} pressed={saved}>
          <Bookmark className={`size-6 ${saved ? 'fill-amber text-amber' : ''}`} aria-hidden />
        </RailButton>
        <RailButton label="Ver otra vez" onClick={clock.restart}>
          <RotateCcw className="size-6" aria-hidden />
        </RailButton>
        <RailButton label={captions ? 'Ocultar subtítulos' : 'Mostrar subtítulos'} onClick={() => setSetting('captions', !captions)} pressed={captions}>
          <CaptionsIcon className={`size-6 ${captions ? '' : 'opacity-50'}`} aria-hidden />
        </RailButton>
        {audio && (
          <RailButton label={sound ? 'Silenciar' : 'Activar sonido'} onClick={() => setSetting('sound', !sound)} pressed={sound}>
            {sound ? <Volume2 className="size-6" aria-hidden /> : <VolumeX className="size-6 opacity-60" aria-hidden />}
          </RailButton>
        )}
        <RailButton label={clock.playing ? 'Pausar' : 'Reproducir'} onClick={clock.ended ? clock.restart : clock.toggle}>
          {clock.playing ? <Pause className="size-6" aria-hidden /> : <Play className="size-6" aria-hidden />}
        </RailButton>
      </div>

      {clock.ended && (
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-ink-deep via-ink-deep/95 to-transparent px-[6cqw] pb-[8cqw] pt-[16cqw]">
          <p className="text-[15px] text-mute">{lesson.concept}</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={clock.restart}>
              <RotateCcw className="size-4" aria-hidden /> Repetir
            </button>
            {onNext && (
              <button type="button" className="btn btn-amber grow" onClick={onNext}>
                {nextLabel}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function RailButton({ label, onClick, pressed, children }: { label: string; onClick: () => void; pressed?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className="grid size-11 place-items-center rounded-full text-white drop-shadow-[0_1px_6px_rgba(7,12,40,.9)] transition-transform active:scale-90"
    >
      {children}
    </button>
  )
}
