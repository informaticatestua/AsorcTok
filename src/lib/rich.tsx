import { Fragment, type ReactNode } from 'react'

/**
 * Pinta el formato mínimo del contenido: `código` y **negrita**.
 * Lo hace a mano (sin innerHTML) para que ningún texto del contenido pueda inyectar HTML.
 */
export function Rich({ text }: { text: string }): ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          return (
            <code key={i} className="code" translate="no">
              {part.slice(1, -1)}
            </code>
          )
        }
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return <strong key={i}>{part.slice(2, -2)}</strong>
        }
        return <Fragment key={i}>{part}</Fragment>
      })}
    </>
  )
}
