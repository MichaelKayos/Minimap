/** Linkziele und Rückverweise aus den sichtbaren Dokumenten sowie Ausschnitte für die Vorschau. */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { EnvironmentFiles } from '../ports/environment-files'
import { basename, candidate, documentLink, headingIds, slug, stem } from '../../shared/markdown-address'
import type { OutputOf } from '../../shared/contract/define'
import type { search } from '../../shared/contract/search'
import type { referencesOf } from './markdown-references'

type Links = OutputOf<typeof search.markdownLinks>
type Document = ReturnType<typeof referencesOf>
export interface Visibility {
  closed(path: string): Promise<boolean>
  named(text: string): boolean
  signal: AbortSignal
  hidden: EntryPath[]
}
export interface Snapshot {
  documents: Document[]
  files: EntryPath[]
  truncated: boolean
}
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

/** Ein Wikilink kann auch ohne Ordnernamen ein verborgenes Dokument meinen. */
function blockedTarget({ hidden, closed, named }: Visibility, source: string) {
  const hiddenNames = new Set(hidden.map((path) => stem(basename(path))))
  return async (link: Document['links'][number]) => {
    if (named(link.target)) return true
    const address = link.target.split('#', 1)[0]!.trim()
    if (link.kind === 'wiki' && !address.includes('/') && hiddenNames.has(stem(address))) return true
    const target = link.kind === 'wiki' ? candidate(address, source) : documentLink(source, link.target)?.path
    return target !== undefined && closed(target)
  }
}

function collectLinks(path: EntryPath, snapshot: Snapshot): Links {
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

function contextsOf(links: Links) {
  const shown = new Map<string, Set<string>>()
  for (const { source, context } of [...links.incoming, ...links.outgoing]) {
    const texts = shown.get(source) ?? new Set<string>()
    texts.add(context)
    shown.set(source, texts)
  }
  return shown
}

/** Ein Absatz kann weitere Ziele enthalten. Nur Absätze prüfen, die tatsächlich in die Antwort kommen. */
async function protectContexts(links: Links, snapshot: Snapshot, visibility: Visibility) {
  const shown = contextsOf(links)
  let remaining = limit
  for (const doc of snapshot.documents) {
    const texts = shown.get(doc.path)
    if (!texts) continue
    const blocked = blockedTarget(visibility, doc.path)
    const hidden = async (link: Document['links'][number]) =>
      visibility.named(link.context) || remaining-- <= 0 || blocked(link)
    for (const link of doc.links) {
      if (visibility.signal.aborted) return
      if (texts.has(link.context) && (await hidden(link))) texts.delete(link.context)
    }
  }
  for (const link of [...links.incoming, ...links.outgoing])
    if (!shown.get(link.source)?.has(link.context)) link.context = ''
}

/** Nur für die höchstens 500 ausgehenden Links nachsehen, wohin Verweise auf der Platte zeigen. */
export async function linksOf(path: EntryPath, snapshot: Snapshot, visibility?: Visibility): Promise<Links> {
  const links = collectLinks(path, snapshot)
  if (!visibility) return links
  const empty: Links = { incoming: [], outgoing: [], truncated: true }
  if (await visibility.closed(path)) return empty
  const blocked = blockedTarget(visibility, path)
  const incoming = links.incoming.filter((link) => !visibility.named(link.target))
  const outgoing: Links['outgoing'] = []
  for (const link of links.outgoing) {
    if (visibility.signal.aborted) return empty
    if (!(await blocked(link))) outgoing.push(link)
  }
  await protectContexts({ ...links, incoming, outgoing }, snapshot, visibility)
  return visibility.signal.aborted ? empty : { ...links, incoming, outgoing }
}
