import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { CircleUserRound, LayoutList, Play, Repeat } from 'lucide-react'
import { LoginPage } from '@/features/auth/LoginPage'
import { PrivacyPage, TermsPage } from '@/features/auth/PrivacyPage'
import { FeedPage, homeUnitId } from '@/features/feed/FeedPage'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { MockPage, UnitTestPage } from '@/features/quiz/TestPage'
import { ReviewPage } from '@/features/review/ReviewPage'
import { ReviewSession } from '@/features/review/ReviewSession'
import { WatchPage } from '@/features/review/WatchPage'
import { TopicsPage } from '@/features/topics/TopicsPage'
import { UnitPage } from '@/features/topics/UnitPage'
import { openDueIds } from '@/content/catalog'
import { hasBackend } from '@/lib/supabase'
import { streakOf, useProgress } from '@/state/progress'
import { useSession } from '@/state/session'
import { Loading, Status } from '@/ui/Status'

const TABS = [
  { to: '/', label: 'Aprender', icon: Play, match: ['/aprender', '/ver'] },
  { to: '/temas', label: 'Temas', icon: LayoutList, match: ['/temas'] },
  { to: '/repaso', label: 'Repaso', icon: Repeat, match: ['/repaso', '/simulacro'] },
  { to: '/perfil', label: 'Perfil', icon: CircleUserRound, match: ['/perfil'] },
]

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* La privacidad y las condiciones se pueden leer sin entrar; todo lo demás pide sesión. */}
        <Route path="/privacidad" element={<PrivacyPage />} />
        <Route path="/condiciones" element={<TermsPage />} />
        <Route path="*" element={<Gate />} />
      </Routes>
    </BrowserRouter>
  )
}

/** El acceso es obligatorio y solo con Google. Sin Supabase configurado (desarrollo en local) se entra sin cuenta. */
function Gate() {
  const user = useSession((s) => s.user)
  const loading = useSession((s) => s.loading)
  if (hasBackend && loading) return <div className="h-dvh"><Loading /></div>
  if (hasBackend && !user) return <LoginPage />
  return <Shell />
}

function Shell() {
  return (
    <>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-amber focus:px-4 focus:py-2 focus:font-semibold focus:text-ink">
        Saltar al contenido
      </a>
      <div className="flex h-dvh flex-col lg:flex-row">
        <Nav />
        <main id="contenido" tabIndex={-1} className="min-h-0 min-w-0 grow outline-none">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/aprender/:unitId" element={<FeedPage />} />
            <Route path="/ver/:lessonId" element={<WatchPage />} />
            <Route path="/temas" element={<TopicsPage />} />
            <Route path="/temas/:unitId" element={<UnitPage />} />
            <Route path="/temas/:unitId/test" element={<UnitTestPage />} />
            <Route path="/repaso" element={<ReviewPage />} />
            <Route path="/repaso/sesion" element={<ReviewSession />} />
            <Route path="/simulacro" element={<MockPage />} />
            <Route path="/perfil" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </>
  )
}

function Home() {
  const unitId = homeUnitId()
  if (!unitId) return <Status title="Todavía no hay temas">El contenido se está preparando.</Status>
  return <Navigate to={`/aprender/${unitId}`} replace />
}

/** Navegación: barra inferior en el móvil, columna a la izquierda en el escritorio. */
function Nav() {
  const { pathname } = useLocation()
  const due = useProgress((s) => openDueIds(s.questions).length)
  const streak = useProgress((s) => streakOf(s.days))
  const isActive = (tab: (typeof TABS)[number]) => (tab.to === '/' && pathname === '/') || tab.match.some((m) => pathname.startsWith(m))

  return (
    <nav
      aria-label="Principal"
      className="order-last flex shrink-0 border-t border-line bg-ink-deep pb-[env(safe-area-inset-bottom)] lg:order-first lg:w-56 lg:flex-col lg:border-r lg:border-t-0 lg:p-4"
    >
      <NavLink to="/" className="mb-6 hidden items-center px-2 font-display text-2xl font-bold lg:flex" aria-label="AsorcTok, inicio">
        asorctok<span className="caret" aria-hidden />
      </NavLink>
      {TABS.map((tab) => {
        const active = isActive(tab)
        const Icon = tab.icon
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            aria-current={active ? 'page' : undefined}
            className={`relative flex grow flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors lg:grow-0 lg:flex-row lg:gap-3 lg:rounded-lg lg:px-3 lg:py-2.5 lg:text-[15px] ${active ? 'text-paper lg:bg-panel' : 'text-dim hover:text-paper'}`}
          >
            <span className="relative">
              <Icon className={`size-6 lg:size-5 ${active && tab.to === '/' ? 'fill-current' : ''}`} aria-hidden />
              {tab.to === '/repaso' && due > 0 && (
                <span className="absolute -right-2.5 -top-1.5 grid min-w-[18px] place-items-center rounded-full bg-amber px-1 text-[10px] font-bold leading-[18px] text-ink lg:hidden">
                  {due > 99 ? '99+' : due}
                </span>
              )}
            </span>
            {tab.label}
            {tab.to === '/repaso' && due > 0 && (
              <span className="ml-auto hidden rounded-full bg-amber px-2 text-xs font-bold leading-5 text-ink lg:block" aria-label={`${due} preguntas pendientes`}>
                {due > 99 ? '99+' : due}
              </span>
            )}
          </NavLink>
        )
      })}
      {streak > 0 && (
        <p className="mt-auto hidden px-3 text-sm text-mute lg:block">
          <span className="font-display text-2xl font-bold text-paper">{streak}</span> {streak === 1 ? 'día seguido' : 'días seguidos'}
        </p>
      )}
    </nav>
  )
}
