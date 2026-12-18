import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { EnvironmentFiles } from '../ports/environment-files'
import { basename, candidate, documentLink, headingIds, slug, stem } from '../../shared/markdown-address'
import type { OutputOf } from '../../shared/contract/define'
import type { search } from '../../shared/contract/search'
import type { FileSearch } from './file-search'

type Links = OutputOf<typeof search.markdownLinks>
type Snapshot = Awaited<ReturnType<FileSearch['markdownOf']>>
type Request = {
  path: EntryPath
  line?: number | undefined
  endLine?: number | undefined
  heading?: string | undefined
}

const missing = { kind: 'missing' } as const
const limit = 500

/** Benannte Abschnitte enden an der nächsten gleich- oder höherrangigen Überschrift. */
async function section(path: EntryPath, text: string, title: string) {
  const { createParser, referencesOf } = await import('./markdown-references')
  const { headings } = referencesOf(createParser(), path, text)
  const id = headingIds()
  const wanted = slug(title)
  const start = headings.find((item) => id(item.text) === wanted)
  if (!start) return undefined
  const end = headings.find((item) => item.line > start.line && item.level <= start.level)
  return { line: start.line, endLine: end ? end.line - 1 : undefined }
}

export async function linkExcerpt(
  files: EnvironmentFiles,
  root: AbsolutePath,
  input: Request
): Promise<OutputOf<typeof search.linkExcerpt>> {
  const { path, heading } = input
  const kind = await files.kind(root, path)
  if (kind === 'folder') {
    const entries = await files.list(root, path)
    return Array.isArray(entries)
      ? {
          kind: 'folder',
          names: entries
            .filter((item) => item.kind !== 'link')
            .slice(0, 8)
            .map((item) => item.name)
        }
      : missing
  }
  if (kind !== 'file') return missing
  const read = await files.readText(root, path, { maxBytes: 1000000 })
  if ('reason' in read) return missing
  const target = heading ? await section(path, read.text, heading) : input
  if (!target) return missing
  const start = (target.line ?? 1) - 1
  const lines = read.text.split(/\r\n?|\n/)
  if (start >= lines.length) return missing
  return {
    kind: 'text',
    text: lines
      .slice(start, Math.min(start + 8, target.endLine ?? Infinity))
      .join('\n')
      .slice(0, 1200)
  }
}

/** Mehrdeutige Wikilinks nicht einem zufälligen Dokument zuschlagen. */
function pointsHere(path: string, documents: Snapshot['documents']) {
  const name = stem(basename(path))
  const unique = documents.filter((doc) => stem(basename(doc.path)) === name).length === 1
  const full = stem(path)
  return (source: string, link: Snapshot['documents'][number]['links'][number]) => {
    if (link.kind === 'link') return documentLink(source, link.target)?.path === path
    const address = link.target.split('#', 1)[0]!.trim()
    if (!address.includes('/')) return unique && stem(address) === name
    const resolved = candidate(address, source)
    return resolved !== undefined && stem(resolved) === full
  }
}

export function linksOf(path: string, snapshot: Snapshot): Links {
  const result: Links = { incoming: [], outgoing: [], truncated: snapshot.truncated }
  const matches = pointsHere(path, snapshot.documents)
  for (const doc of snapshot.documents) {
    const source = doc.path
    for (const link of doc.links) {
      if (source !== path && !matches(source, link)) continue
      const list = source === path ? result.outgoing : result.incoming
      if (list.length === limit) {
        result.truncated = true
        break
      }
      list.push({ source, ...link })
    }
  }
  return result
}
