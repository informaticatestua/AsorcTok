/**
 * El feed vertical: una tarjeta por pantalla, con encaje al deslizar.
 * No sabe nada de vídeos ni de preguntas; solo coloca tarjetas, sabe cuál está
 * en pantalla y deja moverse con el dedo, la rueda o las flechas.
 */
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'

export interface FeedCard {
  key: string
}

export interface FeedControls {
  /** La tarjeta es la que se está viendo. */
  active: boolean
  next: () => void
  goTo: (key: string) => void
}

interface Props<C extends FeedCard> {
  cards: C[]
  /** Tarjeta por la que empezar. */
  startKey?: string
  onActiveChange?: (card: C, index: number) => void
  /** Para mover el feed desde fuera (la lista de vídeos del escritorio). */
  handle?: Ref<Pick<FeedControls, 'goTo' | 'next'>>
  children: (card: C, controls: FeedControls) => ReactNode
}

export function Feed<C extends FeedCard>({ cards, startKey, onActiveChange, handle, children }: Props<C>) {
  const scroller = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(() => Math.max(0, cards.findIndex((c) => c.key === startKey)))
  const activeRef = useRef(active)
  activeRef.current = active

  const scrollTo = useCallback((index: number, smooth = true) => {
    const el = scroller.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ top: index * el.clientHeight, behavior: smooth && !reduce ? 'smooth' : 'instant' })
  }, [])

  // Colocarse en la tarjeta inicial antes de pintar, sin animación.
  useLayoutEffect(() => {
    scrollTo(activeRef.current, false)
  }, [scrollTo])

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const index = Math.min(cards.length - 1, Math.max(0, Math.round(el.scrollTop / el.clientHeight)))
        if (index !== activeRef.current) setActive(index)
      })
    }
    // Al girar el móvil o cambiar el tamaño, la tarjeta activa sigue siendo la misma.
    const onResize = () => scrollTo(activeRef.current, false)
    el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
    }
  }, [cards.length, scrollTo])

  useEffect(() => {
    const card = cards[active]
    if (card) onActiveChange?.(card, active)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, cards])

  const next = useCallback(() => scrollTo(Math.min(cards.length - 1, activeRef.current + 1)), [cards.length, scrollTo])
  const prev = useCallback(() => scrollTo(Math.max(0, activeRef.current - 1)), [scrollTo])
  const goTo = useCallback(
    (key: string) => {
      const index = cards.findIndex((c) => c.key === key)
      if (index >= 0) scrollTo(index)
    },
    [cards, scrollTo],
  )

  useImperativeHandle(handle, () => ({ goTo, next }), [goTo, next])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as HTMLElement).closest('input,textarea,select')) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'j') {
        e.preventDefault()
        next()
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault()
        prev()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev])

  return (
    <div ref={scroller} className="feed" tabIndex={-1}>
      {cards.map((card, index) => (
        <section key={card.key} className="feed-card" aria-hidden={index !== active} inert={index !== active}>
          {/* Solo se monta lo que está en pantalla y sus vecinas: el resto son huecos del mismo tamaño. */}
          {Math.abs(index - active) <= 1 ? children(card, { active: index === active, next, goTo }) : null}
        </section>
      ))}
    </div>
  )
}
