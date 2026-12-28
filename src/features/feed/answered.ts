/**
 * Lo que ya has respondido en Aprender, para que siga a la vista al volver atrás.
 *
 * El feed solo mantiene montada la tarjeta en pantalla y sus vecinas; las demás se desmontan y con
 * ellas el estado de la pregunta. Aquí se guarda, por tarjeta, qué opciones marcaste, y al volver a
 * montarla se enseña ya corregida (sin contar otra vez el intento). Dura lo que dura la sesión.
 */
const answered = new Map<string, number[]>()

export const getAnswered = (key: string) => answered.get(key)
export const setAnswered = (key: string, picked: number[]) => void answered.set(key, picked)
