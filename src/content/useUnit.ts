import { useEffect, useState } from 'react'
import { loadUnit } from './catalog'
import type { Unit } from './types'

/** Carga un tema. `unit` es `undefined` mientras llega y `error` si no existe o falla la red. */
export function useUnit(id: string | undefined): { unit?: Unit; error?: string } {
  const [state, setState] = useState<{ id?: string; unit?: Unit; error?: string }>({})
  useEffect(() => {
    if (!id) return
    let alive = true
    loadUnit(id).then(
      (unit) => alive && setState({ id, unit }),
      () => alive && setState({ id, error: 'No se ha podido cargar este tema. Comprueba la conexión y vuelve a intentarlo.' }),
    )
    return () => {
      alive = false
    }
  }, [id])
  return state.id === id ? { unit: state.unit, error: state.error } : {}
}
