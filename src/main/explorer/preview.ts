/** Liest, was die Vorschau von einer Datei zeigt. */
import { createHash } from 'node:crypto'
import { extname } from 'node:path'
import { PREVIEW_IMAGE_BYTES, PREVIEW_TEXT_BYTES, type FilePreview } from '../../shared/explorer'
import type { Sha1OfBytes } from '../../shared/text-shape'
import { environmentFilesPort } from '../environment-files'
import type { BytesRefusal } from '../ports/environment-files'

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

/** Kennzeichnet Bytes. Zwei Stände mit gleichem Kennzeichen gelten als gleich (`Sha1OfBytes` in `text-shape`). */
export const sha1OfBytes: Sha1OfBytes = (bytes) => createHash('sha1').update(bytes).digest('hex')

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

/** Was die Vorschau zeigt, wenn `readBytes` keine Bytes liefert. */
async function withoutBytes(environmentPath: string, entry: string, reason: BytesRefusal['reason']): Promise<FilePreview> {
  switch (reason) {
    case 'missing':
      return missing
    // Nur ein Verweis nach außen heißt so; ein Pfad hinaus findet nichts.
    case 'outside':
      return (await environmentFilesPort().kind(environmentPath, entry, { follow: false })) === 'link' ? { kind: 'unavailable', reason: 'outside' } : missing
    // Ein Ordner fehlt als Datei; aus einer Pipe oder einem Gerät liest die App nicht.
    case 'not-a-file':
      return (await environmentFilesPort().kind(environmentPath, entry)) === 'folder' ? missing : noPreview
    case 'too-large':
      return { kind: 'none', tooLarge: true }
    case 'failed':
      return { kind: 'unavailable', reason: 'unreadable' }
  }
}

/**
 * Der Pfad kommt aus der Oberfläche. Gelesen wird nur eine Datei, deren
 * aufgelöstes Ziel in der Umgebung liegt; wird es dabei zum Verweis, öffnet
 * die App es nicht. Die Art bestimmt der Name im Baum, nicht der des Ziels.
 */
export async function readPreview(environmentPath: string, entry: unknown): Promise<FilePreview> {
  if (typeof entry !== 'string') return missing
  const extension = extname(entry).toLowerCase()
  const mimeType = imageTypes[extension]
  if (mimeType) {
    const read = await environmentFilesPort().readBytes(environmentPath, entry, PREVIEW_IMAGE_BYTES)
    return 'reason' in read ? withoutBytes(environmentPath, entry, read.reason) : { kind: 'image', mimeType, data: read.data }
  }
  if (neverText.has(extension)) {
    // Nichts zu lesen, aber ob es sie gibt, zählt.
    const read = await environmentFilesPort().readBytes(environmentPath, entry, 0, { mode: 'start' })
    return 'reason' in read ? withoutBytes(environmentPath, entry, read.reason) : noPreview
  }
  // Eins mehr: Die Datei kann inzwischen gewachsen sein.
  const read = await environmentFilesPort().readBytes(environmentPath, entry, PREVIEW_TEXT_BYTES + 1, { mode: 'start' })
  if ('reason' in read) return withoutBytes(environmentPath, entry, read.reason)
  const bytes = read.data
  const cut = read.size > PREVIEW_TEXT_BYTES || bytes.length > PREVIEW_TEXT_BYTES
  const text = decodeText(bytes.subarray(0, PREVIEW_TEXT_BYTES), cut)
  return text === undefined ? noPreview : { kind: 'text', text, truncated: cut, hash: sha1OfBytes(bytes) }
}
