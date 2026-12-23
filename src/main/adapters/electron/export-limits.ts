/**
 * Grenzen der Exportdarstellung (I18, B32), rein und ohne Electron: Die Seite lädt aus einer Temp-Datei statt als
 * `data:`-Adresse, deren Länge Chromium begrenzt. Eine Seite über `MAX_RENDER_BYTES` oder ein PNG über
 * `MAX_PNG_HEIGHT` ist `too_large`; abgeschnitten wird nie still.
 */
import { fileURLToPath } from 'node:url'
import { isAbsolute, normalize } from 'node:path'
import type { ExportRefusal } from '../../../shared/interactions/export/document'

/** So groß darf das HTML einer Darstellung höchstens sein, in UTF-8-Bytes. */
export const MAX_RENDER_BYTES = 32 * 1024 * 1024

/** So hoch darf ein PNG höchstens sein; darüber zeichnet Chromium nicht verlässlich. */
export const MAX_PNG_HEIGHT = 16_000

const TOO_LARGE: ExportRefusal<'too_large'> = { reason: 'too_large' }

/** Ob das HTML in die Darstellung passt. */
export function renderableHtml(html: string): true | ExportRefusal<'too_large'> {
  return Buffer.byteLength(html, 'utf8') > MAX_RENDER_BYTES ? TOO_LARGE : true
}

/** Die Höhe des PNG aus der Höhe des Inhalts (ohne: die des Fensters); über der Grenze `too_large`. */
export function pngHeightOf(content: number | undefined, fallback: number): number | ExportRefusal<'too_large'> {
  const height = Math.max(Math.ceil(content ?? fallback), 1)
  return height > MAX_PNG_HEIGHT ? TOO_LARGE : height
}

/** Ohne Groß- und Kleinschreibung: Die Datei liegt im eigenen Temp-Ordner, Windows und macOS unterscheiden sie nicht. */
const comparable = (path: string) => normalize(path).toLowerCase()

/** Ob `url` genau die Datei `path` meint; jede andere Adresse, auch `data:` und `https:`, nicht. */
export function sameFile(url: string, path: string): boolean {
  if (!url.startsWith('file:')) return false
  try {
    const target = fileURLToPath(url)
    return isAbsolute(target) && comparable(target) === comparable(path)
  } catch {
    return false
  }
}
