/**
 * Reloj de un vídeo. Si la lección tiene audio, el tiempo lo marca el audio (así voz e
 * imagen no se desincronizan nunca); si no lo tiene, o el navegador no deja reproducirlo,
 * el tiempo corre con un temporizador y el vídeo se ve igual, en silencio.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { sharedAudio } from './audio'

interface Options {
  total: number
  src?: string
  /** El vídeo es la tarjeta que se está viendo. */
  active: boolean
  muted: boolean
  onEnd?: () => void
}

export function useLessonClock({ total, src, active, muted, onEnd }: Options) {
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  /** El navegador ha bloqueado el sonido hasta que el usuario toque algo. */
  const [soundBlocked, setSoundBlocked] = useState(false)

  /** Este vídeo tiene ahora mismo el audio compartido. */
  const owns = useRef(false)
  const time = useRef(0)
  const mutedRef = useRef(muted)
  mutedRef.current = muted
  const onEndRef = useRef(onEnd)
  onEndRef.current = onEnd

  const audio = useCallback(() => (owns.current ? sharedAudio() : null), [])

  const startAudio = useCallback(async () => {
    const el = audio()
    if (!el) return
    try {
      await el.play()
    } catch {
      if (!owns.current) return
      // Sin gesto del usuario los navegadores solo permiten audio silenciado.
      el.muted = true
      setSoundBlocked(true)
      await el.play().catch(() => (owns.current = false))
    }
  }, [audio])

  const play = useCallback(() => {
    if (time.current >= total) {
      time.current = 0
      const el = audio()
      if (el) el.currentTime = 0
    }
    setEnded(false)
    setPlaying(true)
    void startAudio()
  }, [audio, startAudio, total])

  const pause = useCallback(() => {
    setPlaying(false)
    audio()?.pause()
  }, [audio])

  const seek = useCallback(
    (to: number) => {
      const next = Math.min(Math.max(0, to), Math.max(0, total - 0.05))
      time.current = next
      const el = audio()
      if (el) el.currentTime = next
      setT(next)
      setEnded(false)
    },
    [audio, total],
  )

  const restart = useCallback(() => {
    seek(0)
    setPlaying(true)
    void startAudio()
  }, [seek, startAudio])

  /** Un toque del usuario desbloquea el sonido si el navegador lo había silenciado. */
  const unblockSound = useCallback(() => {
    const el = audio()
    if (el) el.muted = mutedRef.current
    setSoundBlocked(false)
  }, [audio])

  useEffect(() => {
    const el = audio()
    if (el) el.muted = muted
    if (!muted) setSoundBlocked(false)
  }, [audio, muted])

  // Al entrar en pantalla coge el audio y empieza desde el principio; al salir, lo suelta.
  useEffect(() => {
    if (!active) return
    time.current = 0
    setT(0)
    if (src) {
      const el = sharedAudio()
      el.src = src
      el.muted = mutedRef.current
      owns.current = true
    }
    play()
    return () => {
      setPlaying(false)
      if (owns.current) sharedAudio().pause()
      owns.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, src])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let prev = performance.now()
    let lastPaint = 0
    const tick = (now: number) => {
      const el = audio()
      time.current = el && !el.paused ? el.currentTime : time.current + (now - prev) / 1000
      prev = now
      if (time.current >= total || el?.ended) {
        time.current = total
        setT(total)
        setPlaying(false)
        setEnded(true)
        el?.pause()
        onEndRef.current?.()
        return
      }
      if (now - lastPaint > 45) {
        lastPaint = now
        setT(time.current)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [audio, playing, total])

  // Si la pestaña pasa a segundo plano, el vídeo espera.
  useEffect(() => {
    const onHide = () => document.hidden && pause()
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [pause])

  return { t, playing, ended, soundBlocked, play, pause, seek, restart, unblockSound, toggle: playing ? pause : play }
}
