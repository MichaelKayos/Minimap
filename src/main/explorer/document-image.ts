import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { PREVIEW_IMAGE_BYTES, previewClassOf } from '../../shared/explorer'
import { sniffImageType } from '../../shared/workflow/images'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Eine SVG-Datei bleibt ein isoliertes Bild. Weder HTML einfügen noch ein SVG-Dokument öffnen. */
function matches(data: Uint8Array, mimeType: string) {
  if (mimeType !== 'image/svg+xml') return sniffImageType(data) === mimeType
  const start = new TextDecoder().decode(data.subarray(0, 8192))
  let root = start.trimStart().replace(/^<\?xml\s[^?]*\?>\s*/, '')
  while (root.startsWith('<!--')) {
    const end = root.indexOf('-->')
    if (end < 0) return false
    root = root.slice(end + 3).trimStart()
  }
  return /^<svg(?:\s|>)/.test(root)
}

/** Der Dateizugang prüft den wirklichen Pfad und liest höchstens die Bildgrenze. */
export async function readDocumentImage(files: EnvironmentFiles, environment: AbsolutePath, path: EntryPath) {
  const type = previewClassOf(path)
  if (type.kind !== 'image') return { reason: 'type' } as const
  const read = await files.readBytes(environment, path, PREVIEW_IMAGE_BYTES)
  if ('reason' in read) return read
  if (!matches(read.data, type.mimeType)) return { reason: 'type' } as const
  return { data: read.data, mimeType: type.mimeType }
}
