import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { isMarkdownName } from '../../shared/explorer'
import { relativePath } from '../../shared/workflow/paths'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Eine Umbenennung hat dieselbe Dateikennung. Nur eindeutige Treffer im selben
 * Verzeichnis anbieten. Keine Verweise verfolgen und keine Unterordner durchsuchen. */
export async function renamedMarkdown(files: EnvironmentFiles, root: AbsolutePath, entry: EntryPath, identity: string) {
  const parent = relativePath(entry.split('/').slice(0, -1).join('/'), true)
  if (parent === undefined) return undefined
  const listing = await files.list(root, parent)
  if ('reason' in listing) return undefined
  const candidates = listing.filter((item) => item.kind === 'file' && isMarkdownName(item.name))
  let match: EntryPath | undefined
  for (const item of candidates) {
    const path = childEntry(parent, item.name)
    if (!path || relativePath(path) !== path || path === entry) return undefined
    const stat = await files.stat(root, path)
    if ('reason' in stat) return undefined
    if (stat.identity !== identity) continue
    if (match) return undefined
    match = path
  }
  return match
}
