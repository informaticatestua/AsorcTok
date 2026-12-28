/**
 * Contrato del contenido de aprendizaje.
 *
 * Todo lo que se aprende en la app vive en `content/units/*.json` y cumple estos tipos.
 * `scripts/build-content.mjs` valida cada fichero contra las mismas reglas antes de compilar.
 * La guía para escribir contenido está en `content/GUIA.md`.
 */

/** Texto con formato mínimo: `código` entre acentos graves y **negrita** entre asteriscos. */
export type RichText = string

export type TermLine =
  | { cmd: string; root?: boolean }
  | { out: string }
  | { note: RichText }

export interface CompareSide {
  title: string
  points: RichText[]
}

/** Lo que se ve en pantalla durante una escena. Cada tipo tiene su componente en `src/features/player/scenes`. */
export type Visual =
  | { type: 'hook'; text: RichText; sub?: RichText }
  | { type: 'terminal'; title?: string; lines: TermLine[] }
  | { type: 'anatomy'; command: string; parts: { token: string; label: RichText }[] }
  | { type: 'flow'; title?: string; steps: { label: string; sub?: RichText }[] }
  | { type: 'compare'; left: CompareSide; right: CompareSide; verdict?: RichText }
  | { type: 'file'; path: string; lines: string[]; highlight?: number[]; note?: RichText }
  | { type: 'list'; title?: string; items: RichText[] }
  | { type: 'fact'; big: string; label: RichText; sub?: RichText }
  | { type: 'table'; title?: string; headers: string[]; rows: string[][]; highlightRow?: number }
  | { type: 'trap'; text: RichText; why: RichText }
  | { type: 'recap'; points: RichText[] }

export type VisualType = Visual['type']

export interface Scene {
  /** Lo que dice la voz y lo que sale en los subtítulos. Escrito para el oído. */
  say: string
  visual: Visual
}

/** `banco`: pregunta nueva sobre un dato que pregunta el banco de test de los compañeros. No lleva etiqueta visible. */
export type QuestionSource = 'libro' | 'practica' | 'clase' | 'propia' | 'banco'

export interface Question {
  id: string
  q: RichText
  /** Entre 3 y 5 opciones. La app las baraja al mostrarlas. */
  options: RichText[]
  /** Índices de las opciones correctas. Más de uno = pregunta de respuesta múltiple. */
  answer: number[]
  /** Por qué la correcta es correcta. */
  why: RichText
  /** Por qué falla cada opción incorrecta, por índice. */
  whyNot?: Record<string, RichText>
  src: QuestionSource
  /** 1 = recordar un dato · 2 = aplicar a un caso · 3 = trampa o caso límite. */
  level: 1 | 2 | 3
  /** Vídeo que explica este concepto, para poder volver a verlo al fallar. */
  lesson?: string
}

export interface Lesson {
  id: string
  title: string
  /** Una frase: qué sabrás hacer después de verlo. */
  concept: string
  /** Probabilidad de que caiga en el examen: 1 baja · 2 media · 3 alta. */
  exam: 1 | 2 | 3
  scenes: Scene[]
  /** La pregunta que sigue al vídeo. */
  check: Question
}

export type BlockId = 'bases' | 'almacenamiento' | 'servicios' | 'seguridad' | 'practicas'

export interface Unit {
  id: string
  order: number
  block: BlockId
  /** Etiqueta corta: «Cap. 2», «T0», «P3·A». */
  short: string
  title: string
  summary: string
  lessons: Lesson[]
  /** Banco del test del tema: de aquí salen las 10 preguntas. */
  test: Question[]
}

/** Resumen ligero de una unidad: lo justo para listar y navegar sin cargar el contenido entero. */
export interface UnitMeta {
  id: string
  order: number
  block: BlockId
  short: string
  title: string
  summary: string
  /** Vídeos disponibles: los que ya tienen su vídeo hecho. */
  lessons: { id: string; title: string; exam: 1 | 2 | 3; seconds: number }[]
  /** Vídeos del temario que aún no están hechos: se enseñan bloqueados, como «Próximamente». */
  soon: { id: string; title: string; exam: 1 | 2 | 3; seconds: number }[]
  /** Preguntas de los vídeos disponibles. */
  questionIds: string[]
  testSize: number
}

export interface Catalog {
  units: UnitMeta[]
  totals: { units: number; lessons: number; questions: number }
}

/** Duraciones reales de la voz por escena, si se ha generado audio para la lección. */
export interface AudioManifest {
  [lessonId: string]: { src: string; scenes: number[]; hash?: string; motor?: string }
}

/** Lecciones que ya tienen un reel hecho con el kit de vídeo (un MP4), en vez de escenas animadas. */
export interface VideoManifest {
  [lessonId: string]: { src: string; poster?: string; duration: number }
}
