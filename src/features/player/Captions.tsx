import { useMemo } from 'react'

const MAX_WORDS = 9

/** Parte la narración en frases cortas, cortando en la puntuación cuando se puede. */
function chunk(say: string): string[][] {
  const words = say.trim().split(/\s+/)
  const chunks: string[][] = []
  let current: string[] = []
  for (const word of words) {
    current.push(word)
    const closes = /[.?!:;]$/.test(word) || (/,$/.test(word) && current.length >= 5)
    if (current.length >= MAX_WORDS || (closes && current.length >= 3)) {
      chunks.push(current)
      current = []
    }
  }
  if (current.length) {
    if (current.length < 3 && chunks.length) chunks[chunks.length - 1].push(...current)
    else chunks.push(current)
  }
  return chunks
}

/** Subtítulos: se ve la frase en curso y las palabras ya dichas se encienden. */
export function Captions({ say, p }: { say: string; p: number }) {
  const chunks = useMemo(() => chunk(say), [say])
  const total = chunks.reduce((n, c) => n + c.join(' ').length, 0)
  // La voz ocupa aproximadamente el 92 % de la escena; el resto es el respiro final.
  const position = Math.min(1, p / 0.92) * total
  let passed = 0
  let index = chunks.length - 1
  for (let i = 0; i < chunks.length; i++) {
    const size = chunks[i].join(' ').length
    if (position < passed + size) {
      index = i
      break
    }
    passed += size
  }
  const words = chunks[index]
  const inside = position - passed
  let seen = 0
  return (
    <p className="captions" aria-hidden>
      {words.map((word, i) => {
        const said = inside >= seen
        seen += word.length + 1
        return (
          <span key={`${index}-${i}`} className={said ? 'said' : undefined}>
            {word}{' '}
          </span>
        )
      })}
    </p>
  )
}
