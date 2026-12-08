/** Liest und schreibt die Datei einer Canvas. */
import { createHash, randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, open, realpath, rename, rm, stat, writeFile, type FileHandle } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { CANVAS_EDIT_BYTES, type CanvasState, type CanvasSaveResult } from '../../shared/canvas/model'
import { isInside } from '../folders'
import { resolveEntry } from './entries'

const missing: CanvasState = { kind: 'unavailable', reason: 'missing' }
const unreadable: CanvasState = { kind: 'unavailable', reason: 'unreadable' }

/** Die Prüfsumme, mit der die Oberfläche merkt, ob die Datei sich geändert hat. */
export function sha256OfText(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

/** Die ganze Datei, soweit sie Text in UTF-8 ist. */
async function stateOf(file: FileHandle): Promise<CanvasState> {
  const stats = await file.stat()
  if (stats.isDirectory()) return missing
  // Aus einer Pipe oder einem Gerät liest die App nicht.
  if (!stats.isFile()) return unreadable
  if (stats.size > CANVAS_EDIT_BYTES) return { kind: 'tooLarge' }

  // Eins mehr: Die Datei kann inzwischen gewachsen sein.
  const buffer = new Uint8Array(stats.size + 1)
  let filled = 0
  while (filled < buffer.length) {
    const { bytesRead } = await file.read(buffer, filled, buffer.length - filled, filled)
    if (!bytesRead) break
    filled += bytesRead
  }
  if (filled > CANVAS_EDIT_BYTES) return { kind: 'tooLarge' }
  const bytes = buffer.subarray(0, filled)
  if (bytes.includes(0)) return unreadable
  try {
    // Eine Marke am Anfang bleibt Teil des Textes, damit Schreiben sie nicht verliert.
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    return { kind: 'text', text, hash: sha256OfText(text) }
  } catch {
    return unreadable
  }
}

/** Liest das aufgelöste Ziel. Wird es jetzt zum Verweis, öffnet die App es nicht. */
async function readTarget(target: string): Promise<CanvasState> {
  let file: FileHandle | undefined
  try {
    file = await open(target, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    return await stateOf(file)
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? missing : unreadable
  } finally {
    await file?.close()
  }
}

/** Ein Verweis mit Ziel zeigt nach außen, sonst fehlt das Ziel. */
async function unresolvedReason(path: string): Promise<'missing' | 'outside'> {
  return (await realpath(path).catch(() => undefined)) ? 'outside' : 'missing'
}

/**
 * Der Pfad kommt aus der Oberfläche. Gelesen wird nur eine Datei, deren
 * aufgelöstes Ziel in der Umgebung liegt. Text ohne gültiges JSON liefert sie
 * trotzdem: Das beurteilt die Oberfläche.
 */
export async function readCanvas(environmentPath: string, entry: unknown): Promise<CanvasState> {
  const found = await resolveEntry(environmentPath, entry)
  if (!found) return missing
  if (!found.target) return { kind: 'unavailable', reason: await unresolvedReason(found.path) }
  return readTarget(found.target)
}

function failed(reason: 'missing' | 'outside' | 'unreadable' | 'locked', message: string): CanvasSaveResult {
  return { kind: 'failed', reason, message }
}

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

/** Unter Windows scheitert das Ersetzen, solange ein anderes Programm die Datei hält. */
export async function replaceFile(temp: string, target: string): Promise<void> {
  try {
    await rename(temp, target)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code !== 'EPERM' && code !== 'EBUSY') throw error
    await wait(50)
    await rename(temp, target)
  }
}

function isLocked(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException).code
  return code === 'EPERM' || code === 'EBUSY'
}

/**
 * Ordner und Name einer Datei, die es noch nicht gibt: Der Ordner liegt in der
 * Umgebung, die Datei selbst gibt es nicht. Sonst der Grund.
 */
async function newEntry(
  environmentPath: string,
  entry: string
): Promise<{ folder: string; name: string } | 'missing' | 'outside' | 'exists'> {
  const full = join(environmentPath, entry)
  if (full === join(environmentPath) || !isInside(environmentPath, full)) return 'outside'
  let folder: string
  try {
    folder = await realpath(dirname(full))
  } catch {
    return 'missing'
  }
  if (!isInside(environmentPath, folder)) return 'outside'
  try {
    await lstat(join(folder, basename(full)))
    return 'exists'
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return 'missing'
  }
  return { folder, name: basename(full) }
}

/** Wohin das Speichern schreibt: das aufgelöste Ziel, sein Ordner und ob die Datei neu entsteht. */
interface SaveTarget {
  folder: string
  target: string
  isNew: boolean
}

/** Das Ziel zum Speichern, sonst warum es keines gibt. Ohne `create` entsteht keine neue Datei. */
async function saveTargetOf(
  environmentPath: string,
  entry: string,
  create: boolean
): Promise<SaveTarget | ReturnType<typeof failed>> {
  const found = await resolveEntry(environmentPath, entry)
  if (found) {
    if (found.target) return { folder: dirname(found.target), target: found.target, isNew: false }
    const reason = await unresolvedReason(found.path)
    return failed(reason, `${reason}: ${entry}`)
  }
  const fresh = await newEntry(environmentPath, entry)
  if (fresh === 'outside') return failed('outside', `outside: ${entry}`)
  if (fresh === 'missing' || !create) return failed('missing', `missing: ${entry}`)
  if (fresh === 'exists') {
    // Inzwischen ist sie doch da: Wie jedes Speichern.
    const again = await resolveEntry(environmentPath, entry)
    if (!again?.target) return failed('outside', `outside: ${entry}`)
    return { folder: dirname(again.target), target: again.target, isNew: false }
  }
  return { folder: fresh.folder, target: join(fresh.folder, fresh.name), isNew: true }
}

/** Der Stand der Datei, wenn er nicht mehr der bei `baseHash` ist; sonst `undefined`. */
async function changedSince(target: string, baseHash: string, create: boolean): Promise<CanvasState | undefined> {
  const current = await readTarget(target)
  if (current.kind === 'text' && current.hash === baseHash) return undefined
  // Weg, seit die Oberfläche es sah: Wiederherstellen ist gewollt.
  if (current.kind === 'unavailable' && current.reason === 'missing' && create) return undefined
  return current
}

/**
 * Schreibt `text`, wenn die Datei noch so ist wie bei `baseHash`. Sonst bleibt
 * sie, wie sie ist, und die Antwort nennt ihren Stand. `create` legt eine
 * gelöschte Datei wieder an. Geschrieben wird erst in eine Temp-Datei im Ordner
 * des Ziels und diese dann darüber gelegt: So bleibt ein Verweis ein Verweis,
 * und ein Absturz lässt keine halbe Datei zurück.
 */
export async function saveCanvas(
  environmentPath: string,
  entry: unknown,
  baseHash: string,
  text: string,
  create: boolean
): Promise<CanvasSaveResult> {
  if (typeof entry !== 'string') return failed('missing', 'missing: no path')
  const place = await saveTargetOf(environmentPath, entry, create)
  if ('kind' in place) return place
  const { folder, target, isNew } = place

  const temp = join(folder, `.${basename(target)}.minimap-${randomBytes(6).toString('hex')}.tmp`)
  try {
    await writeFile(temp, text, { encoding: 'utf8', flag: 'wx' })
    // Vergleichen und ersetzen liegen nur durch das Lesen getrennt.
    const changed = isNew ? undefined : await changedSince(target, baseHash, create)
    if (changed) {
      await rm(temp, { force: true })
      return { kind: 'changed', state: changed }
    }
    await replaceFile(temp, target)
    return { kind: 'saved', hash: sha256OfText(text) }
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    const message = error instanceof Error ? error.message : String(error)
    return failed(isLocked(error) ? 'locked' : 'unreadable', message)
  }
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
