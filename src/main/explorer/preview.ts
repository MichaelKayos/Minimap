/** Liest, was die Vorschau von einer Datei zeigt. */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import {
  isHtmlFile,
  isMarkdownName,
  MARKDOWN_READ_BYTES,
  MARKDOWN_RENDER_BYTES,
  PREVIEW_HTML_BYTES,
  PREVIEW_IMAGE_BYTES,
  PREVIEW_TEXT_BYTES,
  previewClassOf,
  type FilePreview
} from '../../shared/explorer'
import { readMarkdownDraft } from './markdown-drafts'
import type { AppData } from '../ports/app-data'
import { decodeText, stripBom, toLf } from '../../shared/text-shape'
import type { BytesRefusal, EnvironmentFiles } from '../ports/environment-files'
import type { ImageOwner } from '../page/image-resources'

/** Eine Bildadresse entsteht erst, wenn der Wächter den Stand wirklich meldet. */
export type PreviewRead = Exclude<FilePreview, { kind: 'image' }> | { kind: 'image' }

const missing: PreviewRead = { kind: 'unavailable', reason: 'missing' }
const noPreview = { kind: 'none' } as const

/** Die Übergabe bezieht sich auf den LF-Text. Ein lokaler Entwurf gilt nur mit unveränderter Dateibasis. */
export async function reviewSource(
  files: EnvironmentFiles,
  appData: AppData,
  root: AbsolutePath,
  path: EntryPath,
  version: string
) {
  const disk = await readPreview(files, root, path)
  if (disk.kind !== 'text' || disk.truncated) return null
  const local = readMarkdownDraft(appData, root, path)
  if ('reason' in local) return null
  if (local.draft && local.draft.baseHash !== disk.hash) return null
  const text = toLf(local.draft?.text ?? disk.text)
  return files.hash.sha256OfText(text) === version ? text : null
}

export async function reviewCurrent(...args: Parameters<typeof reviewSource>) {
  return (await reviewSource(...args)) !== null
}

/** Prüft bei einer gezielten Rücknahme erneut den vollständigen Dateistand einschließlich BOM. */
export async function markdownCurrent(
  files: EnvironmentFiles,
  root: AbsolutePath,
  path: EntryPath,
  expected: string
): Promise<boolean> {
  const read = await files.readBytes(root, path, PREVIEW_TEXT_BYTES)
  return !('reason' in read) && read.size === read.data.length && files.hash.sha1OfBytes(read.data) === expected
}

/** Was die Vorschau zeigt, wenn `readBytes` keine Bytes liefert. */
async function withoutBytes(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  reason: BytesRefusal['reason']
): Promise<PreviewRead> {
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
  entry: EntryPath,
  context: 'file' | 'canvas' = 'file'
): Promise<PreviewRead> {
  const preview = previewClassOf(entry)
  if (preview.kind !== 'text') {
    // Beim Bild nur Lesbarkeit und Größe prüfen. Das Schema liest den Inhalt.
    const read = await files.readBytes(environmentPath, entry, 0, { mode: 'start' })
    if ('reason' in read) return withoutBytes(files, environmentPath, entry, read.reason)
    if (preview.kind === 'no-text') return noPreview
    return read.size > PREVIEW_IMAGE_BYTES ? { kind: 'none', tooLarge: true } : { kind: 'image' }
  }
  return readTextPreview(files, environmentPath, entry, context)
}

async function readTextPreview(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  context: 'file' | 'canvas'
): Promise<PreviewRead> {
  // Eins mehr: Die Datei kann inzwischen gewachsen sein.
  const limit = context === 'file' && isMarkdownName(entry) ? MARKDOWN_READ_BYTES : PREVIEW_TEXT_BYTES
  const read = await files.readBytes(environmentPath, entry, limit + 1, { mode: 'start' })
  if ('reason' in read) return withoutBytes(files, environmentPath, entry, read.reason)
  const bytes = read.data
  const size = Math.max(read.size, bytes.length)
  const cut = size > limit
  // Die Vorschau zeigt den Text ohne Marke am Anfang.
  const decoded = decodeText(bytes.subarray(0, limit), cut)
  const text = decoded === undefined ? undefined : stripBom(decoded)
  if (text === undefined) return noPreview
  const shown: PreviewRead = { kind: 'text', text, truncated: cut, hash: files.hash.sha1OfBytes(bytes) }
  if (limit === MARKDOWN_READ_BYTES && size > PREVIEW_TEXT_BYTES) {
    return { ...shown, markdownMode: size > MARKDOWN_RENDER_BYTES ? 'large' : 'deferred' }
  }
  return isHtmlFile(entry) && read.size > PREVIEW_HTML_BYTES ? { ...shown, tooLargeToRender: true } : shown
}

/** Die aktuellen Bilder eines Feldes, bei einer Canvas eines je Dateiknoten. */
export function previewImages(owner: ImageOwner, root: AbsolutePath) {
  const urls = new Map<string, string>()
  function forget(key: string): void {
    const url = urls.get(key)
    if (url) owner.revoke(url)
    urls.delete(key)
  }
  function show(key: string, entry: EntryPath | undefined, read: PreviewRead): FilePreview {
    forget(key)
    if (read.kind !== 'image') return read
    const url = entry && owner.issue({ root, entry })
    if (!url) return noPreview
    urls.set(key, url)
    return { kind: 'image', url }
  }
  return { show, forget, dispose: () => urls.forEach((_, key) => forget(key)) }
}
