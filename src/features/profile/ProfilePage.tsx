/** Perfil: cuenta, cómo vas y preferencias. */
import { Link } from 'react-router-dom'
import { useMemo } from 'react'
import { catalog, EXAM_DATE } from '@/content/catalog'
import { hasBackend } from '@/lib/supabase'
import { isMastered } from '@/lib/srs'
import { dayKey, daysUntil } from '@/lib/time'
import { streakOf, useProgress, type Settings } from '@/state/progress'
import { displayName, useSession } from '@/state/session'

export function ProfilePage() {
  const { user, loading, sync, googleReady, signIn, signOut } = useSession()
  const lessons = useProgress((s) => s.lessons)
  const questions = useProgress((s) => s.questions)
  const days = useProgress((s) => s.days)
  const settings = useProgress((s) => s.settings)
  const setSetting = useProgress((s) => s.setSetting)
  const reset = useProgress((s) => s.reset)

  const stats = useMemo(() => {
    const states = Object.values(questions)
    const answers = states.reduce((n, q) => n + q.n, 0)
    const right = states.reduce((n, q) => n + q.ok, 0)
    return {
      streak: streakOf(days),
      watched: Object.values(lessons).filter((l) => l.views > 0).length,
      mastered: states.filter(isMastered).length,
      accuracy: answers ? Math.round((right / answers) * 100) : null,
    }
  }, [lessons, questions, days])
  const today = days[dayKey()]?.lessons ?? 0
  const left = daysUntil(EXAM_DATE)
  const pending = catalog.totals.lessons - stats.watched

  return (
    <div className="thin-scroll h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-8">
        <h1 className="font-display text-4xl font-bold leading-none">{user ? displayName(user) : 'Perfil'}</h1>

        <section className="mt-6 rounded-2xl bg-panel p-5">
          {user ? (
            <>
              <p className="font-semibold">Sesión iniciada como {user.email}</p>
              <p className="mt-1 text-mute">
                {sync === 'syncing' ? 'Guardando tu progreso…' : sync === 'error' ? 'No se ha podido guardar en la nube. Tu progreso sigue en este dispositivo y se reintentará solo.' : 'Tu progreso está guardado en tu cuenta y te sigue a cualquier dispositivo.'}
              </p>
              <button type="button" className="btn btn-ghost mt-4" onClick={() => void signOut()}>Cerrar sesión</button>
              <p className="mt-3 text-sm text-dim"><Link to="/privacidad" className="underline underline-offset-4">Qué datos se guardan</Link> · <Link to="/condiciones" className="underline underline-offset-4">Condiciones de uso</Link></p>
            </>
          ) : hasBackend && googleReady !== false ? (
            <>
              <p className="font-semibold">Guarda tu progreso en tu cuenta</p>
              <p className="mt-1 text-mute">Ahora mismo tu historial, tus guardados y tu repaso viven solo en este navegador. Entra con Google y los tendrás en el móvil y en el ordenador; lo que ya llevas hecho se conserva.</p>
              <button type="button" className="btn btn-primary mt-4" disabled={loading || googleReady === null} onClick={() => void signIn()}>Entrar con Google</button>
            </>
          ) : (
            <>
              <p className="font-semibold">Estás en modo invitado</p>
              <p className="mt-1 text-mute">Tu historial, tus guardados y tu repaso se guardan en este navegador. El inicio de sesión con Google todavía no está conectado en esta versión.</p>
            </>
          )}
        </section>

        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 border-y border-line/70 py-5 sm:grid-cols-4">
          <Stat label={stats.streak === 1 ? 'día seguido' : 'días seguidos'} value={String(stats.streak)} />
          <Stat label="vídeos vistos" value={`${stats.watched}/${catalog.totals.lessons}`} />
          <Stat label="preguntas dominadas" value={String(stats.mastered)} />
          <Stat label="de acierto" value={stats.accuracy === null ? '–' : `${stats.accuracy} %`} />
        </dl>
        {left > 0 && pending > 0 && (
          <p className="mt-3 text-mute">
            Faltan {left} días para el examen y te quedan {pending} vídeos. Para verlos todos y dejar la última semana solo para repasar, necesitas unos {Math.ceil(pending / Math.max(1, left - 6))} al día.
          </p>
        )}

        <h2 className="mb-1 mt-8 text-sm font-medium text-mute">Preferencias</h2>
        <div className="divide-y divide-line/70 border-y border-line/70">
          <Toggle label="Voz" hint="Narración de los vídeos, cuando el vídeo la tiene." value={settings.sound} onChange={(v) => setSetting('sound', v)} />
          <Toggle label="Subtítulos" hint="El texto de la narración, frase a frase." value={settings.captions} onChange={(v) => setSetting('captions', v)} />
          <Toggle label="Pasar a la pregunta al acabar el vídeo" hint="Si lo quitas, el vídeo se queda parado al terminar." value={settings.autoAdvance} onChange={(v) => setSetting('autoAdvance', v)} />
          <label className="flex items-center justify-between gap-4 py-3.5">
            <span>
              <span className="block font-medium">Meta diaria</span>
              <span className="text-sm text-mute">Vídeos nuevos al día. Hoy llevas {today}.</span>
            </span>
            <select
              className="rounded-lg border border-line bg-ink px-3 py-2"
              value={settings.dailyGoal}
              onChange={(e) => setSetting('dailyGoal', Number(e.target.value) as Settings['dailyGoal'])}
            >
              {[3, 6, 9, 12, 15, 20].map((n) => (
                <option key={n} value={n}>{n} vídeos</option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          className="mt-8 text-sm text-mute underline-offset-4 hover:text-ko hover:underline"
          onClick={() => {
            if (window.confirm('Se borrará todo tu progreso de este dispositivo: historial, guardados y repaso. No se puede deshacer. ¿Borrar?')) reset()
          }}
        >
          Borrar el progreso de este dispositivo
        </button>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dd className="font-display text-3xl font-bold tabular-nums">{value}</dd>
      <dt className="text-sm text-mute">{label}</dt>
    </div>
  )
}

function Toggle({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
      <span>
        <span className="block font-medium">{label}</span>
        <span className="text-sm text-mute">{hint}</span>
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={value} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-panel-hi transition-colors after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-mute after:transition-transform peer-checked:bg-cobalt peer-checked:after:translate-x-5 peer-checked:after:bg-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-amber" />
    </label>
  )
}
