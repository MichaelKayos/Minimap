/** Liest, was die Vorschau von einer Datei zeigt. */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import {
  isHtmlFile,
  PREVIEW_HTML_BYTES,
  PREVIEW_IMAGE_BYTES,
  PREVIEW_TEXT_BYTES,
  previewClassOf,
  type FilePreview
} from '../../shared/explorer'
import { decodeText, stripBom } from '../../shared/text-shape'
import type { BytesRefusal, EnvironmentFiles } from '../ports/environment-files'

const missing: FilePreview = { kind: 'unavailable', reason: 'missing' }
const noPreview: FilePreview = { kind: 'none' }

/** Was die Vorschau zeigt, wenn `readBytes` keine Bytes liefert. */
async function withoutBytes(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  reason: BytesRefusal['reason']
): Promise<FilePreview> {
  switch (reason) {
    case 'missing':
      return missing
    // Nur ein Verweis nach außen heißt so; ein Pfad hinaus findet nichts.
    case 'outside':
      return (await files.kind(environmentPath, entry, { follow: false })) === 'link'
        ? { kind: 'unavailable', reason: 'outside' }
        : missing
    // Ein Ordner fehlt als Datei; aus einer Pipe oder einem Gerät liest die App nicht.
    case 'not-a-file':
      return (await files.kind(environmentPath, entry)) === 'folder' ? missing : noPreview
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
export async function readPreview(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath
): Promise<FilePreview> {
  const preview = previewClassOf(entry)
  if (preview.kind === 'image') {
    const read = await files.readBytes(environmentPath, entry, PREVIEW_IMAGE_BYTES)
    return 'reason' in read
      ? withoutBytes(files, environmentPath, entry, read.reason)
      : { kind: 'image', mimeType: preview.mimeType, data: read.data }
  }
  if (preview.kind === 'no-text') {
    // Nichts zu lesen, aber ob es sie gibt, zählt.
    const read = await files.readBytes(environmentPath, entry, 0, { mode: 'start' })
    return 'reason' in read ? withoutBytes(files, environmentPath, entry, read.reason) : noPreview
  }
  // Eins mehr: Die Datei kann inzwischen gewachsen sein.
  const read = await files.readBytes(environmentPath, entry, PREVIEW_TEXT_BYTES + 1, { mode: 'start' })
  if ('reason' in read) return withoutBytes(files, environmentPath, entry, read.reason)
  const bytes = read.data
  const cut = read.size > PREVIEW_TEXT_BYTES || bytes.length > PREVIEW_TEXT_BYTES
  // Die Vorschau zeigt den Text ohne Marke am Anfang.
  const decoded = decodeText(bytes.subarray(0, PREVIEW_TEXT_BYTES), cut)
  const text = decoded === undefined ? undefined : stripBom(decoded)
  if (text === undefined) return noPreview
  const shown: FilePreview = { kind: 'text', text, truncated: cut, hash: files.hash.sha1OfBytes(bytes) }
  return isHtmlFile(entry) && read.size > PREVIEW_HTML_BYTES ? { ...shown, tooLargeToRender: true } : shown
}
