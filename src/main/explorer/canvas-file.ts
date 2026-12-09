/** Liest und schreibt die Datei einer Canvas. */
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { CANVAS_EDIT_BYTES, type CanvasState, type CanvasSaveResult } from '../../shared/canvas/model'
import type { FileReason } from '../ports/environment-files'
import { environmentFiles as files } from '../adapters/node-files/text-files'

const missing: CanvasState = { kind: 'unavailable', reason: 'missing' }
const unreadable: CanvasState = { kind: 'unavailable', reason: 'unreadable' }

/**
 * Der Pfad kommt aus der Oberfläche. Gelesen wird nur eine Datei, deren
 * aufgelöstes Ziel in der Umgebung liegt, ganz, soweit sie Text in UTF-8 ist.
 * Text ohne gültiges JSON liefert sie trotzdem: Das beurteilt die Oberfläche.
 */
export async function readCanvas(environmentPath: string, entry: unknown): Promise<CanvasState> {
  if (typeof entry !== 'string') return missing
  const read = await files.readText(environmentPath, entry, { maxBytes: CANVAS_EDIT_BYTES })
  if ('text' in read) return { kind: 'text', text: read.text, hash: read.version }
  switch (read.reason) {
    case 'too-large':
      return { kind: 'tooLarge' }
    // Nur ein Verweis nach außen heißt so; ein Pfad hinaus findet nichts.
    case 'outside':
      return (await files.kind(environmentPath, entry, { follow: false })) === 'link' ? { kind: 'unavailable', reason: 'outside' } : missing
    case 'missing':
      return missing
    // Aus einer Pipe oder einem Gerät liest die App nicht.
    case 'not-a-file':
    case 'not-text':
    case 'failed':
      return unreadable
  }
}

function failed(reason: FileReason, entry: string): CanvasSaveResult {
  const shown = reason === 'missing' || reason === 'outside' || reason === 'locked' ? reason : 'unreadable'
  return { kind: 'failed', reason: shown, message: `${reason}: ${entry}` }
}

/**
 * Schreibt `text`, wenn die Datei noch so ist wie bei `baseHash`. Sonst bleibt
 * sie, wie sie ist, und die Antwort nennt ihren Stand. `create` legt eine
 * gelöschte Datei wieder an; ohne entsteht keine neue Datei. Geschrieben wird
 * über den Datei-Port: erst in eine Temp-Datei im Ordner des Ziels, die dann
 * darüber liegt. So bleibt ein Verweis ein Verweis, und ein Absturz lässt
 * keine halbe Datei zurück.
 */
export async function saveCanvas(
  environmentPath: string,
  entry: unknown,
  baseHash: string,
  text: string,
  create: boolean
): Promise<CanvasSaveResult> {
  if (typeof entry !== 'string') return { kind: 'failed', reason: 'missing', message: 'missing: no path' }
  const written = await files.writeText(environmentPath, entry, text, { version: baseHash })
  if ('version' in written) return { kind: 'saved', hash: written.version }
  if (written.reason !== 'changed') return failed(written.reason, entry)
  const current = await readCanvas(environmentPath, entry)
  if (current.kind !== 'unavailable' || current.reason !== 'missing') return { kind: 'changed', state: current }
  // Die Datei fehlt: Wiederherstellen ist gewollt, sonst entsteht nichts.
  if (!create) return failed('missing', entry)
  const again = await files.writeText(environmentPath, entry, text, 'absent')
  if ('version' in again) return { kind: 'saved', hash: again.version }
  return again.reason === 'exists' ? { kind: 'changed', state: await readCanvas(environmentPath, entry) } : failed(again.reason, entry)
}

/** Ist das ein Ordner? */
async function isFolder(path: string): Promise<boolean> {
  return (await stat(path).catch(() => undefined))?.isDirectory() ?? false
}

/**
 * Der Vault einer Canvas: der nächste Ordner mit `.obsidian` von ihrem Ordner
 * aufwärts bis zur Umgebung. Relativ zur Umgebung mit `/`, leer für die
 * Umgebung selbst und wenn es keinen gibt.
 */
export async function vaultRootOf(environmentPath: string, canvasEntry: string): Promise<string> {
  const parts = canvasEntry.split(/[\\/]/).filter((part) => part && part !== '.')
  parts.pop()
  for (let depth = parts.length; depth >= 0; depth--) {
    const folder = parts.slice(0, depth)
    if (await isFolder(join(environmentPath, ...folder, '.obsidian'))) return folder.join('/')
  }
  return ''
}
