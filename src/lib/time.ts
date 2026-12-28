export const DAY_MS = 86_400_000

/** Clave de día en hora local: «2027-01-11». */
export function dayKey(ts: number = Date.now()): string {
  const d = new Date(ts)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** «hoy», «ayer», «hace 3 días», «12 dic». */
export function relativeDay(ts: number, now: number = Date.now()): string {
  const days = Math.round((new Date(dayKey(now)).getTime() - new Date(dayKey(ts)).getTime()) / DAY_MS)
  if (days <= 0) return 'hoy'
  if (days === 1) return 'ayer'
  if (days < 7) return `hace ${days} días`
  return new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

/** Días naturales que faltan hasta una fecha «AAAA-MM-DD». */
export function daysUntil(isoDate: string, now: number = Date.now()): number {
  return Math.ceil((new Date(`${isoDate}T00:00:00`).getTime() - new Date(dayKey(now)).getTime()) / DAY_MS)
}
