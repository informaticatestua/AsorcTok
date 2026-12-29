/** Privacidad y condiciones de uso. Páginas públicas: se pueden leer sin entrar. */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

const CONTACT = 'informaticatestua@gmail.com'
const UPDATED = '29 de diciembre de 2026'

export function PrivacyPage() {
  return (
    <Legal title="Privacidad" other={{ to: '/condiciones', label: 'Condiciones de uso' }}>
      <p className="mt-3 text-lg text-mute">
        AsorcTok es una web de estudio hecha por estudiantes de la Universidad de Alicante para preparar la asignatura ASORC. No es un servicio oficial de la universidad.
      </p>

      <Section title="Qué se guarda de ti">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>De tu cuenta de Google, al entrar: tu nombre, tu correo y tu foto de perfil. Nada más: la web no lee tu correo, tus contactos ni tus ficheros.</li>
          <li>Tu progreso de estudio: qué vídeos has visto y guardado, qué has respondido a cada pregunta y cuándo toca repasarla, las notas de tus tests y los días que has estudiado.</li>
        </ul>
      </Section>

      <Section title="Para qué">
        <p>Solo para que tu progreso sea tuyo y te siga de un dispositivo a otro, y para decidir qué te toca repasar. No hay publicidad, no se vende ni se cede a nadie y no se usa para nada más.</p>
      </Section>

      <Section title="Dónde está">
        <p>
          En una base de datos de Supabase alojada en la Unión Europea (Irlanda). Cada persona solo puede leer y escribir sus propias filas. En tu navegador se guarda una copia de tu
          progreso y la sesión iniciada, para que la web funcione rápido; se borra al cerrar sesión. La web no usa cookies de publicidad ni de analítica. Las visitas se cuentan de forma
          anónima y sin cookies con Vercel Web Analytics (página visitada, procedencia, país, tipo de dispositivo y navegador).
        </p>
      </Section>

      <Section title="Cómo borrarlo">
        <p>
          Escribe a <Mail /> desde el correo con el que entras y se borrará tu cuenta con todo tu progreso. También puedes quitarle el acceso a AsorcTok desde la configuración de
          seguridad de tu cuenta de Google.
        </p>
      </Section>
    </Legal>
  )
}

export function TermsPage() {
  return (
    <Legal title="Condiciones de uso" other={{ to: '/privacidad', label: 'Privacidad' }}>
      <p className="mt-3 text-lg text-mute">Al entrar en AsorcTok aceptas estas condiciones. Si no estás de acuerdo, no uses la web.</p>

      <Section title="Qué es AsorcTok">
        <p>
          Una web gratuita de estudio hecha por estudiantes para preparar la asignatura ASORC de la Universidad de Alicante. No es un servicio oficial: no tiene relación con la
          universidad, con el profesorado ni con los autores o editores de la bibliografía de la asignatura.
        </p>
      </Section>

      <Section title="El contenido puede tener errores">
        <p>
          Los guiones, los vídeos, las voces y las preguntas se han elaborado a partir del temario de la asignatura con ayuda de herramientas de inteligencia artificial. Se han
          revisado, pero pueden contener errores, omisiones o datos desactualizados. Se ofrecen «tal cual», sin garantía de ningún tipo: ni de que sean correctos o completos, ni de
          que coincidan con lo que entra en el examen, ni de que con ellos se apruebe. No sustituyen a las clases, a los apuntes ni a la bibliografía oficial: contrasta siempre con
          ellos.
        </p>
      </Section>

      <Section title="Sin responsabilidad por el uso">
        <p>
          Usas AsorcTok bajo tu exclusiva responsabilidad. En la máxima medida que permita la ley, sus autores no responden de ningún daño o perjuicio, directo o indirecto, que derive
          del uso de la web o de la imposibilidad de usarla: entre otros, los resultados que obtengas en exámenes o prácticas, las decisiones que tomes a partir de su contenido, los
          fallos al aplicar en sistemas reales lo que aquí se explica, la pérdida de tu progreso o de tus datos, y las interrupciones, errores o cierre del servicio.
        </p>
      </Section>

      <Section title="Disponibilidad">
        <p>La web puede cambiar, dejar de funcionar o cerrarse en cualquier momento y sin aviso. No se garantiza que tu progreso se conserve.</p>
      </Section>

      <Section title="Uso permitido">
        <p>
          Es para estudiar, a título personal. No está permitido usarla para copiar en pruebas de evaluación, intentar acceder a los datos de otras personas, sobrecargar el servicio ni
          redistribuir su contenido con fines comerciales. Se puede retirar el acceso a quien lo haga.
        </p>
      </Section>

      <Section title="Derechos de terceros">
        <p>
          El temario y la bibliografía de la asignatura pertenecen a sus autores. Las preguntas marcadas «Del libro» evalúan los mismos conceptos que las del libro, con enunciados
          propios. Si eres titular de algún contenido y crees que no debería estar aquí, escribe a <Mail /> y se retirará.
        </p>
      </Section>

      <Section title="Cambios">
        <p>Estas condiciones pueden actualizarse. La versión vigente es siempre la publicada en esta página.</p>
      </Section>
    </Legal>
  )
}

function Legal({ title, other, children }: { title: string; other: { to: string; label: string }; children: ReactNode }) {
  return (
    <div className="thin-scroll h-dvh overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-8">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-paper">
          <ArrowLeft className="size-4" aria-hidden /> AsorcTok
        </Link>
        <h1 className="mt-5 font-display text-4xl font-bold leading-none">{title}</h1>
        {children}
        <p className="mt-8 text-sm text-dim">
          Última actualización: {UPDATED}. Contacto: <Mail />. Consulta también: <Link to={other.to} className="underline underline-offset-4">{other.label}</Link>.
        </p>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2 text-xl font-semibold">{title}</h2>
      <div className="text-mute">{children}</div>
    </section>
  )
}

function Mail() {
  return <a className="text-cyan underline underline-offset-4" href={`mailto:${CONTACT}`}>{CONTACT}</a>
}
