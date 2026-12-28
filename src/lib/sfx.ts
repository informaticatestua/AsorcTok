/**
 * Sonidos cortos de la interfaz, generados al vuelo con Web Audio (no hay ficheros que descargar).
 * Acierto: dos notas que suben. Fallo: un zumbido grave que baja.
 */
let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx ??= new Ctor()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

/** Una nota con ataque rápido y caída suave; `to` hace que el tono se deslice hasta esa frecuencia. */
function note(c: AudioContext, opts: { freq: number; to?: number; at: number; dur: number; type: OscillatorType; gain: number }) {
  const t0 = c.currentTime + opts.at
  const osc = c.createOscillator()
  const amp = c.createGain()
  osc.type = opts.type
  osc.frequency.setValueAtTime(opts.freq, t0)
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t0 + opts.dur)
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.exponentialRampToValueAtTime(opts.gain, t0 + 0.015)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur)
  osc.connect(amp).connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + opts.dur + 0.02)
}

/** Suena al comprobar una respuesta: `true` acierto, `false` fallo. */
export function playResult(correct: boolean) {
  const c = audio()
  if (!c) return
  if (correct) {
    note(c, { freq: 660, at: 0, dur: 0.16, type: 'triangle', gain: 0.22 })
    note(c, { freq: 990, at: 0.11, dur: 0.3, type: 'triangle', gain: 0.22 })
  } else {
    note(c, { freq: 190, to: 110, at: 0, dur: 0.34, type: 'sawtooth', gain: 0.16 })
    note(c, { freq: 150, to: 90, at: 0.04, dur: 0.34, type: 'square', gain: 0.07 })
  }
}
