/** Sesión del usuario (Google a través de Supabase) y estado de la sincronización. */
import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { pullAndMerge, startAutoPush } from './sync'

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

interface SessionStore {
  user: User | null
  /** Todavía no sabemos si hay sesión guardada. */
  loading: boolean
  sync: SyncStatus
  /** Google está activado como proveedor en Supabase (null = aún no se sabe). */
  googleReady: boolean | null
  signIn: () => Promise<void>
  signOut: () => Promise<void>
  setSync: (sync: SyncStatus) => void
}

export const useSession = create<SessionStore>()((set) => ({
  user: null,
  loading: supabase !== null,
  sync: 'idle',
  googleReady: null,
  signIn: async () => {
    if (!supabase) return
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/perfil` },
    })
  },
  signOut: async () => {
    await supabase?.auth.signOut()
    set({ user: null, sync: 'idle' })
  },
  setSync: (sync) => set({ sync }),
}))

/** Se llama una vez al arrancar: recupera la sesión y engancha la sincronización. */
export function initSession() {
  if (!supabase) return
  startAutoPush()
  // Si Google aún no está activado en el proyecto, el botón de entrar no se ofrece.
  const url = import.meta.env.VITE_SUPABASE_URL as string
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string
  fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    .then((r) => r.json())
    .then((settings: { external?: { google?: boolean } }) => useSession.setState({ googleReady: !!settings.external?.google }))
    .catch(() => useSession.setState({ googleReady: false }))
  supabase.auth.onAuthStateChange((_event, session) => {
    const prev = useSession.getState().user
    const user = session?.user ?? null
    useSession.setState({ user, loading: false })
    // Fuera del callback de auth: Supabase no permite llamar a su API desde dentro.
    if (user && user.id !== prev?.id) setTimeout(() => void pullAndMerge(user.id), 0)
  })
}

export function displayName(user: User): string {
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined
  return meta?.full_name ?? meta?.name ?? user.email?.split('@')[0] ?? 'Estudiante'
}
