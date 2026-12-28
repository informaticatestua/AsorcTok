import type { ReactNode } from 'react'

/** Pantalla de espera o de error, centrada. */
export function Status({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid h-full place-items-center p-8 text-center">
      <div className="max-w-sm">
        <p className="text-lg font-semibold">{title}</p>
        {children && <div className="mt-2 text-mute">{children}</div>}
      </div>
    </div>
  )
}

export function Loading() {
  return (
    <div className="grid h-full place-items-center" role="status" aria-label="Cargando">
      <span className="font-mono text-mute">
        Cargando…<span className="caret" aria-hidden />
      </span>
    </div>
  )
}
