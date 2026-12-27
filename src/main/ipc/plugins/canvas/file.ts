/** Liest und schreibt die Datei einer Canvas. */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../../../shared/brands'
import { CANVAS_EDIT_BYTES, type CanvasState, type CanvasSaveResult } from '../../../../shared/canvas/model'
import { fileProblem } from '../../../../shared/file-problem'
import type { EnvironmentFiles, FileReason } from '../../../ports/environment-files'

const missing: CanvasState = { kind: 'unavailable', reason: 'missing' }
const unreadable: CanvasState = { kind: 'unavailable', reason: 'unreadable' }

/**
 * Der Pfad kommt aus der Oberfläche. Gelesen wird nur eine Datei, deren
 * aufgelöstes Ziel in der Umgebung liegt, ganz, soweit sie Text in UTF-8 ist.
 * Text ohne gültiges JSON liefert sie trotzdem: Das beurteilt die Oberfläche.
 */
export async function readCanvas(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath
): Promise<CanvasState> {
  const read = await files.readText(environmentPath, entry, { maxBytes: CANVAS_EDIT_BYTES })
  if ('text' in read) return { kind: 'text', text: read.text, hash: read.version }
  switch (read.reason) {
    case 'too-large':
      return { kind: 'tooLarge' }
    // Nur ein Verweis nach außen heißt so; ein Pfad hinaus findet nichts.
    case 'outside':
      return (await files.kind(environmentPath, entry, { follow: false })) === 'link'
        ? { kind: 'unavailable', reason: 'outside' }
        : missing
    case 'missing':
      return missing
    // Aus einer Pipe oder einem Gerät liest die App nicht.
    case 'not-a-file':
    case 'not-text':
    case 'failed':
      return unreadable
  }
}

/** Was beim Speichern heißt: Die Datei ist nicht mehr der Stand `baseHash`; die Antwort nennt ihren Stand. */
const DIFFERENT: readonly FileReason[] = ['changed', 'exists', 'too-large', 'not-text']

/**
 * Schreibt `text`, wenn die Datei noch so ist wie bei `baseHash`. Sonst bleibt
 * sie, wie sie ist, und die Antwort nennt ihren Stand. `create` legt eine
 * gelöschte Datei wieder an; ohne entsteht keine neue Datei. Geschrieben wird
 * über `update` des Datei-Ports (architecture/90): erst in eine Temp-Datei im Ordner
 * des Ziels, die dann darüber liegt. So bleibt ein Verweis ein Verweis, und ein
 * Absturz lässt keine halbe Datei zurück.
 */
export async function saveCanvas(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  baseHash: string,
  text: string,
  create: boolean
): Promise<CanvasSaveResult> {
  const result = await files.update(environmentPath, entry, () => text, {
    expect: { version: baseHash },
    create,
    maxBytes: CANVAS_EDIT_BYTES
  })
  if (!('reason' in result)) return { kind: 'saved', hash: result.version }
  if (!DIFFERENT.includes(result.reason)) return { kind: 'failed', ...fileProblem(result.reason, entry) }
  const current = await readCanvas(files, environmentPath, entry)
  // Die Datei fehlt und soll nicht wieder entstehen.
  if (current.kind === 'unavailable' && current.reason === 'missing') {
    return { kind: 'failed', ...fileProblem('missing', entry) }
  }
  return { kind: 'changed', state: current }
}

/**
 * Der Vault einer Canvas: der nächste Ordner mit `.obsidian` von ihrem Ordner
 * aufwärts bis zur Umgebung. Relativ zur Umgebung mit `/`, leer für die
 * Umgebung selbst und wenn es keinen gibt.
 */
export async function vaultRootOf(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  canvasEntry: EntryPath
): Promise<EntryPath> {
  const parts = canvasEntry.split(/[\\/]/).filter((part) => part && part !== '.')
  parts.pop()
  for (let depth = parts.length; depth >= 0; depth--) {
    const folder = parts.slice(0, depth)
    const vault = childEntry(ROOT_ENTRY, ...folder)
    if (vault !== undefined && (await files.kind(environmentPath, childEntry(vault, '.obsidian'))) === 'folder')
      return vault
  }
  return ROOT_ENTRY
}
