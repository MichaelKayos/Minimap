import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { childEntry } from '../../shared/brands'
import type { OutputOf } from '../../shared/contract/define'
import type { preview } from '../../shared/contract/preview'
import { isMarkdownName, PREVIEW_IMAGE_BYTES } from '../../shared/explorer'
import { sniffImageType } from '../../shared/workflow/images'
import { ticketImageExtensions } from '../../shared/workflow/model'
import { relativePath } from '../../shared/workflow/paths'
import type { EnvironmentFiles } from '../ports/environment-files'

interface Request {
  path: EntryPath
  folder: string
  name: string
  data: Uint8Array
}

/** Nur Namen unterhalb des Dokumentordners. Der Port prüft zusätzlich den aufgelösten Pfad. */
function destination({ path, folder, name }: Request) {
  if (!isMarkdownName(path) || relativePath(path) !== path || relativePath(folder) !== folder) return undefined
  if (!name || name.includes('/') || relativePath(name) !== name || name.length > 140) return undefined
  const destination = path.slice(0, path.lastIndexOf('/') + 1) + folder
  if (/(^|\/)\.git(\/|$)/i.test(destination)) return undefined
  return relativePath(destination)
}

/** Auch bei konkurrierenden Einfügevorgängen entscheidet erst das exklusive Anlegen. */
export async function saveDocumentImage(
  files: EnvironmentFiles,
  root: AbsolutePath,
  request: Request
): Promise<OutputOf<typeof preview.saveDocumentImage>> {
  const { path, name, data } = request
  const folder = destination(request)
  if (!folder) return { reason: 'invalid' }
  if (data.byteLength > PREVIEW_IMAGE_BYTES) return { reason: 'too-large' }
  const type = sniffImageType(data)
  if (!type) return { reason: 'type' }
  const kind = await files.kind(root, path)
  if (typeof kind !== 'string') return kind
  if (kind !== 'file') return { reason: 'not-a-file' }
  const prepared = await files.makeFolder(root, folder, { parents: true })
  if (typeof prepared !== 'string') return prepared
  for (let n = 1; n <= 1000; n++) {
    const filename = name + (n === 1 ? '' : '-' + n) + '.' + ticketImageExtensions[type]
    const entry = childEntry(folder, filename)
    if (!entry) return { reason: 'invalid' }
    const saved = await files.createExclusive(root, entry, data)
    if (!('reason' in saved)) return { path: request.folder + '/' + filename }
    if (saved.reason !== 'exists') return saved
  }
  return { reason: 'exists' }
}
