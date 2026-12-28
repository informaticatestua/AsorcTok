/**
 * Un vídeo hecho con el kit de vídeo (MP4 de verdad, con sus subtítulos y efectos dentro).
 * Misma cabecera y mismos controles que el reproductor de escenas: tocar pausa, guardar, repetir, sonido.
 */
import { useEffect, useRef, useState } from 'react'
import { Bookmark, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { useProgress } from '@/state/progress'
import type { PlayerProps } from './LessonPlayer'

export function ReelPlayer({ lesson, video, context, position, active, onEnded, nextLabel = 'Responder', onNext }: PlayerProps & { video: { src: string; poster?: string } }) {
  const el = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [progress, setProgress] = useState(0)
  /** El navegador ha silenciado el vídeo hasta que el usuario toque algo. */
  const [soundBlocked, setSoundBlocked] = useState(false)
  const sound = useProgress((s) => s.settings.sound)
  const saved = useProgress((s) => !!s.lessons[lesson.id]?.saved)
  const setSetting = useProgress((s) => s.setSetting)
  const toggleSaved = useProgress((s) => s.toggleSaved)
  const lessonSeen = useProgress((s) => s.lessonSeen)
  const onEndedRef = useRef(onEnded)
  onEndedRef.current = onEnded

  const start = async (v: HTMLVideoElement) => {
    try {
      await v.play()
    } catch {
      // Sin gesto del usuario los navegadores solo dejan reproducir en silencio.
      v.muted = true
      setSoundBlocked(true)
      await v.play().catch(() => {})
    }
  }

  // Al entrar en pantalla empieza desde el principio; al salir, se para.
  useEffect(() => {
    const v = el.current
    if (!v) return
    if (active) {
      v.currentTime = 0
      v.muted = !useProgress.getState().settings.sound
      setEnded(false)
      void start(v)
    } else {
      v.pause()
    }
  }, [active])

  useEffect(() => {
    if (el.current && !soundBlocked) el.current.muted = !sound
  }, [sound, soundBlocked])

  // La barra de progreso avanza fotograma a fotograma mientras se reproduce.
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      const v = el.current
      if (v?.duration) setProgress(v.currentTime / v.duration)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const restart = () => {
    const v = el.current
    if (!v) return
    v.currentTime = 0
    setEnded(false)
    void start(v)
  }
  const toggle = () => {
    const v = el.current
    if (!v) return
    if (soundBlocked && sound) {
      v.muted = false
      return setSoundBlocked(false)
    }
    if (ended) restart()
    else if (v.paused) void start(v)
    else v.pause()
  }

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as HTMLElement).closest('input,textarea,select')) return
      const key = e.key.toLowerCase()
      const v = el.current
      if (key === ' ' || key === 'k') {
        e.preventDefault()
        toggle()
      } else if (key === 'arrowright' && v) v.currentTime = Math.min(v.duration - 0.1, v.currentTime + 3)
      else if (key === 'arrowleft' && v) v.currentTime = Math.max(0, v.currentTime - 3)
      else if (key === 'r') restart()
      else if (key === 'm') setSetting('sound', !sound)
      else if (key === 'g') toggleSaved(lesson.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="stage bg-ink-deep">
      <p className="sr-only">{lesson.scenes.map((s) => s.say).join(' ')}</p>
      <video
        ref={el}
        src={video.src}
        poster={video.poster}
        playsInline
        preload={active ? 'auto' : 'metadata'}
        className="absolute inset-0 size-full object-contain"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setEnded(true)
          setProgress(1)
          lessonSeen(lesson.id)
          onEndedRef.current?.()
        }}
      />
      <button type="button" className="absolute inset-0 block w-full cursor-default" onClick={toggle} aria-label={playing ? 'Pausar el vídeo' : 'Reproducir el vídeo'} />

      <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-ink-deep/70 to-transparent px-[4cqw] pb-[6cqw] pt-[3.5cqw]">
        <div className="h-[3px] overflow-hidden rounded-full bg-white/25">
          <div className="h-full origin-left rounded-full bg-white" style={{ transform: `scaleX(${progress})` }} />
        </div>
        <div className="mt-[2.4cqw] flex items-baseline justify-between gap-3 text-[13px] text-white/85">
          <span className="truncate font-medium">{context}</span>
          {position && <span className="shrink-0 tabular-nums text-white/70">{position}</span>}
        </div>
      </div>

      {!playing && !ended && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="grid size-16 place-items-center rounded-full bg-ink-deep/70 backdrop-blur-sm">
            <Play className="size-7 translate-x-0.5 fill-white text-white" aria-hidden />
          </span>
        </div>
      )}

      {soundBlocked && sound && playing && (
        <button type="button" onClick={toggle} className="absolute left-1/2 top-[24cqw] flex -translate-x-1/2 items-center gap-2 rounded-full bg-amber px-4 py-2 text-sm font-semibold text-ink">
          <Volume2 className="size-4" aria-hidden /> Toca para oír la voz
        </button>
      )}

      <div className={`absolute bottom-[8cqw] right-[2.5cqw] flex-col items-center gap-1 ${ended ? 'hidden' : 'flex'}`}>
        <Rail label={saved ? 'Quitar de guardados' : 'Guardar para repasar'} onClick={() => toggleSaved(lesson.id)} pressed={saved}>
          <Bookmark className={`size-6 ${saved ? 'fill-amber text-amber' : ''}`} aria-hidden />
        </Rail>
        <Rail label="Ver otra vez" onClick={restart}>
          <RotateCcw className="size-6" aria-hidden />
        </Rail>
        <Rail label={sound ? 'Silenciar' : 'Activar sonido'} onClick={() => setSetting('sound', !sound)} pressed={sound}>
          {sound ? <Volume2 className="size-6" aria-hidden /> : <VolumeX className="size-6 opacity-60" aria-hidden />}
        </Rail>
        <Rail label={playing ? 'Pausar' : 'Reproducir'} onClick={toggle}>
          {playing ? <Pause className="size-6" aria-hidden /> : <Play className="size-6" aria-hidden />}
        </Rail>
      </div>

      {ended && (
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-ink-deep via-ink-deep/95 to-transparent px-[6cqw] pb-[8cqw] pt-[16cqw]">
          <p className="text-[15px] text-paper">{lesson.concept}</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={restart}>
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

function Rail({ label, onClick, pressed, children }: { label: string; onClick: () => void; pressed?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={pressed} title={label} className="grid size-11 place-items-center rounded-full text-white drop-shadow-[0_1px_6px_rgba(7,12,40,.9)] transition-transform active:scale-90">
      {children}
    </button>
  )
}


