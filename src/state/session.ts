/** Sesión del usuario (Google a través de Supabase) y estado de la sincronización. */
import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { useProgress } from './progress'
import { pullAndMerge, push, startAutoPush } from './sync'

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

interface SessionStore {
  user: User | null
  /** Todavía no sabemos si hay sesión guardada. */
  loading: boolean
  sync: SyncStatus
  /** Google está activado como proveedor en Supabase (null = aún no se sabe). */
  googleReady: boolean | null
  /** El acceso ha fallado (cualquier motivo): se muestra un aviso genérico, sin dar detalles. */
  authError: boolean
  signIn: () => Promise<void>
  signOut: () => Promise<void>
  setSync: (sync: SyncStatus) => void
}

export const useSession = create<SessionStore>()((set) => ({
  user: null,
  loading: supabase !== null,
  sync: 'idle',
  googleReady: null,
  authError: false,
  signIn: async () => {
    if (!supabase) return
    set({ authError: false })
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    })
  },
  signOut: async () => {
    // Primero se sube lo que quede pendiente; después el navegador se queda sin progreso de nadie.
    await push().catch(() => undefined)
    manualSignOut = true
    await supabase?.auth.signOut()
    manualSignOut = false
    useProgress.getState().release()
    set({ user: null, sync: 'idle' })
  },
  setSync: (sync) => set({ sync }),
}))

/** Verdadero mientras la propia persona pulsa «Cerrar sesión» (para no confundirlo con un cierre forzado). */
let manualSignOut = false

/**
 * Si Supabase devuelve a la web con un error de acceso (cuenta bloqueada, permiso denegado, etc.),
 * lo guardamos como aviso genérico y quitamos los parámetros de la dirección. Nunca se enseña el motivo.
 */
export function consumeAuthErrorFromUrl(): boolean {
  const { search, hash, pathname } = window.location
  const params = new URLSearchParams(`${search}&${hash.replace(/^#/, '')}`)
  if (!params.has('error') && !params.has('error_code') && !params.has('error_description')) return false
  window.history.replaceState(null, '', pathname)
  return true
}

/** Se llama una vez al arrancar: recupera la sesión y engancha la sincronización. */
export function initSession() {
  if (!supabase) return
  if (consumeAuthErrorFromUrl()) useSession.setState({ authError: true })
  startAutoPush()
  // Si Google aún no está activado en el proyecto, el botón de entrar no se ofrece.
  const url = import.meta.env.VITE_SUPABASE_URL as string
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string
  fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    .then((r) => r.json())
    .then((settings: { external?: { google?: boolean } }) => useSession.setState({ googleReady: !!settings.external?.google }))
    .catch(() => useSession.setState({ googleReady: false }))
  supabase.auth.onAuthStateChange((event, session) => {
    const prev = useSession.getState().user
    const user = session?.user ?? null
    useSession.setState({ user, loading: false })
    // La sesión se cierra sola (cuenta bloqueada, token revocado…): mismo aviso genérico, sin motivo.
    if (event === 'SIGNED_OUT' && prev && !manualSignOut) useSession.setState({ authError: true })
    // Fuera del callback de auth: Supabase no permite llamar a su API desde dentro.
    if (user && user.id !== prev?.id) {
      // Lo guardado en este navegador pasa a ser de esta cuenta (o se vacía, si era de otra).
      useProgress.getState().claim(user.id)
      setTimeout(() => void pullAndMerge(user.id), 0)
    }
  })
}

export function displayName(user: User): string {
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined
  return meta?.full_name ?? meta?.name ?? user.email?.split('@')[0] ?? 'Estudiante'
}
