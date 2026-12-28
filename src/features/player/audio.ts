/**
 * Un único elemento de audio para toda la app.
 *
 * En el móvil (sobre todo en iOS) cada elemento de audio nuevo necesita un toque del
 * usuario para poder sonar. Con uno solo, basta el primer toque en cualquier parte:
 * a partir de ahí cada vídeo cambia la pista y suena sin pedir nada más.
 */
let element: HTMLAudioElement | null = null

export function sharedAudio(): HTMLAudioElement {
  if (!element) {
    element = new Audio()
    element.preload = 'auto'
  }
  return element
}

// Un WAV vacío: sirve para «estrenar» el elemento dentro del primer gesto del usuario.
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='

/** Se llama una vez al arrancar: desbloquea el audio con el primer toque o tecla. */
export function installAudioUnlock() {
  const unlock = () => {
    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('keydown', unlock, true)
    const audio = sharedAudio()
    if (audio.getAttribute('src')) return // ya hay un vídeo usándolo: lo desbloquea su propio toque
    audio.src = SILENCE
    audio.play().then(() => audio.pause()).catch(() => {})
  }
  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('keydown', unlock, true)
}
