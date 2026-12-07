/** Liest, was die Vorschau von einer Datei zeigt. */
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { open, realpath, type FileHandle } from 'node:fs/promises'
import { extname } from 'node:path'
import { PREVIEW_IMAGE_BYTES, PREVIEW_TEXT_BYTES, type FilePreview } from '../../shared/explorer'
import { resolveEntry } from './entries'

const imageTypes: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp'
}

/** Ein PDF kann als reiner Text beginnen und ist trotzdem keiner. */
const neverText = new Set(['.pdf'])

const missing: FilePreview = { kind: 'unavailable', reason: 'missing' }
const noPreview: FilePreview = { kind: 'none' }

/** Kennzeichnet Bytes. Zwei Stände mit gleichem Kennzeichen gelten als gleich. */
export const sha1OfBytes = (bytes: Uint8Array): string => createHash('sha1').update(bytes).digest('hex')

/** Höchstens `length` Bytes vom Anfang. */
export async function readStart(file: FileHandle, length: number): Promise<Uint8Array> {
  const buffer = new Uint8Array(length)
  let filled = 0
  while (filled < length) {
    const { bytesRead } = await file.read(buffer, filled, length - filled, filled)
    if (!bytesRead) break
    filled += bytesRead
  }
  return buffer.subarray(0, filled)
}

/** `undefined`, wenn das kein Text in UTF-8 ist. */
function decodeText(bytes: Uint8Array, truncated: boolean): string | undefined {
  if (bytes.includes(0)) return undefined
  try {
    // Bei einem Anfang fällt ein halbes Zeichen am Ende weg.
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: truncated })
  } catch {
    return undefined
  }
}

async function previewOf(file: FileHandle, extension: string): Promise<FilePreview> {
  const stats = await file.stat()
  // Aus einer Pipe oder einem Gerät liest die App nicht.
  if (!stats.isFile()) return noPreview

  const mimeType = imageTypes[extension]
  if (mimeType) {
    if (stats.size > PREVIEW_IMAGE_BYTES) return { kind: 'none', tooLarge: true }
    return { kind: 'image', mimeType, data: await readStart(file, stats.size) }
  }
  if (neverText.has(extension)) return noPreview

  const truncated = stats.size > PREVIEW_TEXT_BYTES
  // Eins mehr: Die Datei kann inzwischen gewachsen sein.
  const bytes = await readStart(file, PREVIEW_TEXT_BYTES + 1)
  const cut = truncated || bytes.length > PREVIEW_TEXT_BYTES
  const text = decodeText(bytes.subarray(0, PREVIEW_TEXT_BYTES), cut)
  return text === undefined ? noPreview : { kind: 'text', text, truncated: cut, hash: sha1OfBytes(bytes) }
}

/**
 * Der Pfad kommt aus der Oberfläche. Gelesen wird nur eine Datei, deren
 * aufgelöstes Ziel in der Umgebung liegt.
 */
export async function readPreview(environmentPath: string, entry: unknown): Promise<FilePreview> {
  const found = await resolveEntry(environmentPath, entry)
  if (!found) return missing
  if (!found.target) {
    // Ein Verweis mit Ziel zeigt also nach außen.
    const exists = await realpath(found.path).catch(() => undefined)
    return exists ? { kind: 'unavailable', reason: 'outside' } : missing
  }
  let file: FileHandle | undefined
  try {
    // Das Ziel ist aufgelöst: Wird es jetzt zum Verweis, öffnet die App es
    // nicht. Ohne `O_NONBLOCK` wartete das Öffnen einer Pipe auf einen Schreiber.
    file = await open(
      found.target,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
    )
    if ((await file.stat()).isDirectory()) return missing
    // Die Art bestimmt der Name im Baum, nicht der des Ziels.
    return await previewOf(file, extname(found.path).toLowerCase())
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return missing
    return { kind: 'unavailable', reason: 'unreadable' }
  } finally {
    await file?.close()
  }
}
