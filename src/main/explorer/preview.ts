/** Liest, was die Vorschau von einer Datei zeigt. */
import { createHash } from 'node:crypto'
import type { FileHandle } from 'node:fs/promises'
import { extname } from 'node:path'
import { PREVIEW_IMAGE_BYTES, PREVIEW_TEXT_BYTES, type FilePreview } from '../../shared/explorer'
import type { Sha1OfBytes } from '../../shared/text-shape'
import { environmentFiles as files } from '../adapters/node-files/text-files'
import type { ReadResult } from '../ports/environment-files'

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

/** Was die Vorschau aus einem Ergebnis von `readBytes` zeigt, das keine Bytes hat. */
function withoutBytes(kind: Exclude<ReadResult['kind'], 'bytes'>): FilePreview {
  if (kind === 'missing' || kind === 'folder') return missing
  if (kind === 'unreadable') return { kind: 'unavailable', reason: 'unreadable' }
  // Aus einer Pipe oder einem Gerät liest die App nicht.
  return kind === 'tooLarge' ? { kind: 'none', tooLarge: true } : noPreview
}

/** Liest das aufgelöste Ziel; `extension` ist die des Namens im Baum. */
async function previewOf(target: string, extension: string): Promise<FilePreview> {
  const mimeType = imageTypes[extension]
  if (mimeType) {
    const read = await files.readBytes(target, PREVIEW_IMAGE_BYTES)
    return read.kind === 'bytes' ? { kind: 'image', mimeType, data: read.data } : withoutBytes(read.kind)
  }
  if (neverText.has(extension)) {
    // Nichts zu lesen, aber ob es sie gibt, zählt.
    const read = await files.readBytes(target, 0, { mode: 'start' })
    return read.kind === 'bytes' ? noPreview : withoutBytes(read.kind)
  }
  // Eins mehr: Die Datei kann inzwischen gewachsen sein.
  const read = await files.readBytes(target, PREVIEW_TEXT_BYTES + 1, { mode: 'start' })
  if (read.kind !== 'bytes') return withoutBytes(read.kind)
  const bytes = read.data
  const cut = read.size > PREVIEW_TEXT_BYTES || bytes.length > PREVIEW_TEXT_BYTES
  const text = decodeText(bytes.subarray(0, PREVIEW_TEXT_BYTES), cut)
  return text === undefined ? noPreview : { kind: 'text', text, truncated: cut, hash: sha1OfBytes(bytes) }
}

/**
 * Der Pfad kommt aus der Oberfläche. Gelesen wird nur eine Datei, deren
 * aufgelöstes Ziel in der Umgebung liegt.
 */
export async function readPreview(environmentPath: string, entry: unknown): Promise<FilePreview> {
  const found = await files.resolve(environmentPath, entry)
  if (found.kind === 'link' && found.to === 'outside') return { kind: 'unavailable', reason: 'outside' }
  if (found.kind !== 'entry') return missing
  // Das Ziel ist aufgelöst: Wird es jetzt zum Verweis, öffnet die App es nicht.
  // Die Art bestimmt der Name im Baum, nicht der des Ziels.
  return previewOf(found.target, extname(found.path).toLowerCase())
}
