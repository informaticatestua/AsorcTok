/**
 * Portada y puerta de entrada: la app solo se usa con sesión iniciada, y solo se entra con Google.
 * Lo que se ve es el producto: un vídeo de verdad sonando en un móvil, con su pregunta y su repaso alrededor.
 */
import { Link } from 'react-router-dom'
import { Check, Flame, Repeat } from 'lucide-react'
import { bookPagesCovered, catalog, videoManifest } from '@/content/catalog'
import { useSession } from '@/state/session'

/** Vídeos de la portada: el que suena en el móvil y los dos que asoman detrás. */
const pick = (ids: string[]) => ids.map((id) => videoManifest[id]).find(Boolean) ?? Object.values(videoManifest)[0]
const HERO = pick(['cap05-l02', 'cap03-l12'])
const LEFT = pick(['cap04-l11', 'cap03-l02'])
const RIGHT = pick(['cap03-l12', 'cap02-l05'])

export function LoginPage() {
  const { loading, googleReady, authError, signIn } = useSession()
  return (
    <div className="cover thin-scroll relative h-dvh overflow-x-hidden overflow-y-auto bg-ink-deep">
      <div className="relative mx-auto flex min-h-full max-w-6xl flex-col items-center gap-9 px-6 pb-10 pt-9 lg:flex-row-reverse lg:justify-between lg:gap-14 lg:px-12 lg:py-12">
        <Showcase />

        <div className="flex w-full max-w-md flex-col gap-5 lg:min-w-0 lg:shrink">
          <p className="flex items-center gap-2.5 font-mono text-lg">
            <img src="/favicon.svg" alt="" className="size-7 rounded-lg" /> AsorcTok
          </p>
          <h1 className="font-display text-[clamp(2.7rem,11.5vw,4.2rem)] font-bold leading-[0.95] lg:text-[4.6rem]">
            ASORC en vídeos de <span className="cover-accent">40 segundos</span>
          </h1>
          <p className="text-lg text-mute">Un concepto por vídeo, su pregunta justo después y un repaso que te lo vuelve a preguntar antes de que se te olvide.</p>

          <div className="flex flex-col gap-2">
            <button type="button" className="cover-cta" disabled={loading || googleReady !== true} onClick={() => void signIn()}>
              <GoogleMark /> Entrar con Google
            </button>
            {googleReady === false && <p className="text-sm text-amber">El acceso con Google se está activando. Vuelve a intentarlo dentro de unos minutos.</p>}
            {authError && <p role="alert" className="text-sm text-amber">Hay un fallo en la web. Inténtalo de nuevo más tarde.</p>}
          </div>

          <dl className="flex gap-7 border-t border-line/70 pt-4">
            <Fact value={catalog.totals.lessons} label="vídeos" />
            <Fact value={catalog.totals.questions} label="preguntas" />
            <Fact value={bookPagesCovered} label="páginas de LPIC-2 resumidas" />
          </dl>

          <p className="text-sm text-dim">
            Entras con tu cuenta de Google para que tu progreso, tus guardados y tu repaso sean solo tuyos y te sigan del móvil al ordenador. No se publica nada en tu nombre. Al entrar
            aceptas las <Link to="/condiciones" className="underline underline-offset-4 hover:text-mute">condiciones de uso</Link> y la{' '}
            <Link to="/privacidad" className="underline underline-offset-4 hover:text-mute">política de privacidad</Link>.
          </p>
        </div>
      </div>
    </div>
  )
}

/** El móvil con un vídeo real en marcha, dos vídeos más asomando detrás y, flotando, la pregunta y el repaso. */
function Showcase() {
  return (
    <div className="cover-stage" aria-hidden>
      <div className="cover-aura" />
      {LEFT?.poster && <img src={LEFT.poster} alt="" className="cover-card cover-card-left" />}
      {RIGHT?.poster && <img src={RIGHT.poster} alt="" className="cover-card cover-card-right" />}
      <div className="cover-phone">
        {HERO && <video src={HERO.src} poster={HERO.poster} autoPlay muted loop playsInline preload="metadata" className="size-full object-cover" />}
      </div>
      <p className="cover-chip cover-chip-a">
        <span className="grid size-6 place-items-center rounded-full bg-ok text-ink"><Check className="size-4" strokeWidth={3} /></span> Correcto
      </p>
      <p className="cover-chip cover-chip-b">
        <Repeat className="size-4 text-amber" /> Repaso: te toca hoy
      </p>
      <p className="cover-chip cover-chip-c">
        <Flame className="size-4 text-amber" /> 6 días seguidos
      </p>
    </div>
  )
}

function Fact({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <dd className="font-display text-3xl font-bold tabular-nums leading-none">{value}</dd>
      <dt className="mt-1 text-sm text-mute">{label}</dt>
    </div>
  )
}

/** La «G» de Google, dibujada en línea (sin cargar nada de fuera). */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.6c0-1.6-.1-3.1-.4-4.6H24v9.1h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3.1-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}
