#!/usr/bin/env node
/**
 * Mete en la app un reel hecho con el kit de vídeo (un MP4 de verdad) como vídeo de una lección.
 *
 *   node scripts/add-reel.mjs <id-de-lección> <ruta/al/reel.mp4>
 *
 * Lo pasa a un tamaño cómodo para el móvil (720×1280, H.264 + AAC), saca la portada y lo apunta en
 * src/content/generated/videos.json. Desde ese momento la lección se ve con ese vídeo en vez de con
 * las escenas animadas.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MANIFEST = path.join(ROOT, 'src/content/generated/videos.json')
const [lessonId, source] = process.argv.slice(2)
if (!lessonId || !source || !fs.existsSync(source)) {
  console.error('Uso: node scripts/add-reel.mjs <id-de-lección> <ruta/al/reel.mp4>')
  process.exit(1)
}
const unitFile = path.join(ROOT, 'content/units', `${lessonId.slice(0, lessonId.indexOf('-'))}.json`)
if (!fs.existsSync(unitFile) || !JSON.parse(fs.readFileSync(unitFile, 'utf8')).lessons.some((l) => l.id === lessonId)) {
  console.error(`No existe la lección «${lessonId}».`)
  process.exit(1)
}

const dir = path.join(ROOT, 'public/video')
fs.mkdirSync(dir, { recursive: true })
const mp4 = path.join(dir, `${lessonId}.mp4`)
const jpg = path.join(dir, `${lessonId}.jpg`)
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', source, '-vf', 'scale=720:1280:flags=lanczos,fps=30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', mp4])
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.05', '-i', mp4, '-frames:v', '1', '-q:v', '4', jpg])
const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4]).toString())
const version = fs.statSync(mp4).mtimeMs.toString(36).slice(-6)

const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {}
manifest[lessonId] = { src: `/video/${lessonId}.mp4?v=${version}`, poster: `/video/${lessonId}.jpg?v=${version}`, duration: Math.round(duration * 100) / 100 }
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1))
console.log(`✓ ${lessonId}: ${duration.toFixed(1)} s, ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB → public/video/${lessonId}.mp4`)
// Los subtítulos que se pueden activar debajo del vídeo salen de los datos del reel.
execFileSync('node', [path.join(ROOT, 'scripts/subtitulos-reels.mjs'), lessonId], { stdio: 'inherit' })
