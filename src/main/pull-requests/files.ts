import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { parseWorktreeList } from '../../shared/git/worktree-output'
import { parseRecord, type RecordContent } from '../../shared/pull-request-record'
import type { PrResult, PullRequest } from '../../shared/pull-requests'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Git } from '../ports/git'
import { writeRecord } from './records'

const directory = childEntry(ROOT_ENTRY, '.minimap', 'pull-requests')
type Files = Pick<EnvironmentFiles, 'readText' | 'list' | 'makeFolder' | 'writeText' | 'hash'>
interface Source extends RecordContent {
  root: AbsolutePath
  path: EntryPath
  version: string
}
export interface Catalog {
  records: Map<string, Source>
  branches: Map<string, AbsolutePath>
  conflicts: Set<string>
  /** IDs mit einer Kopie in mehr als einer Arbeitskopie. */
  copied: Set<string>
  /** IDs aus den Dateinamen, deren Datensatz sich in einer Arbeitskopie nicht lesen ließ. */
  unreadable: Set<string>
  invalid: number
}

export async function checkouts(root: AbsolutePath, git: Git) {
  const [raw, known] = await Promise.all([git.workflow.listWorktrees(root), git.nativeFolders.list(root)])
  const available = 'value' in known ? known.value.map((f) => f.path) : [root]
  const entries = 'value' in raw ? parseWorktreeList(raw.value) : undefined
  const branches = new Map<string, AbsolutePath>()
  for (const entry of entries ?? []) {
    const path = available.find((p) => p.replaceAll('\\', '/') === entry.path.replaceAll('\\', '/'))
    if (path && entry.branch && !entry.prunable && !entry.bare) branches.set(entry.branch, path)
  }
  return branches
}

function addSource(catalog: Catalog, next: Source) {
  const { id, branch } = next.item
  const prior = catalog.records.get(id)
  if (prior) catalog.copied.add(id)
  const here = branch ? catalog.branches.get(branch) : undefined
  next.item.worktree = here ?? null
  if (prior && prior.item.branch !== branch) {
    catalog.conflicts.add(id)
    return
  }
  if (!prior || here === next.root) {
    catalog.records.set(id, next)

    return
  }
  if (prior.root !== here && prior.version !== next.version) catalog.conflicts.add(id)
}

async function readSource(files: Pick<Files, 'readText'>, root: AbsolutePath, path: EntryPath, name: string) {
  const read = await files.readText(root, path, { maxBytes: 1024 * 1024 })
  if ('reason' in read) return
  const content = parseRecord(read.text)
  if (!content || name !== content.item.id + '.md') return
  return { ...content, root, path, version: read.version }
}

/** Die Datensätze eines Ordners, deren Kennung `wanted` nimmt; `unread`: Mindestens einer ließ sich nicht lesen. */
export async function recordsIn(
  files: Pick<Files, 'list' | 'readText'>,
  root: AbsolutePath,
  wanted: (id: string) => boolean = () => true
): Promise<{ items: PullRequest[]; unread: boolean }> {
  const list = await files.list(root, directory)
  if ('reason' in list) return { items: [], unread: list.reason !== 'missing' }
  const items: PullRequest[] = []
  let unread = false
  for (const { name, kind } of list) {
    const path = childEntry(directory, name)
    if (kind !== 'file' || !name.endsWith('.md') || !path || !wanted(name.slice(0, -3))) continue
    const source = await readSource(files, root, path, name)
    if (source) items.push(source.item)
    else unread = true
  }
  return { items, unread }
}

async function collect(files: Files, root: AbsolutePath, catalog: Catalog) {
  const list = await files.list(root, directory)
  if ('reason' in list) {
    if (list.reason !== 'missing') catalog.invalid++
    return
  }
  for (const file of list) {
    if (!file.name.endsWith('.md')) continue
    const path = childEntry(directory, file.name)
    const source = path && file.kind === 'file' ? await readSource(files, root, path, file.name) : undefined
    if (source) addSource(catalog, source)
    else {
      catalog.invalid++
      catalog.unreadable.add(file.name.slice(0, -'.md'.length))
    }
  }
}

export async function scan(files: Files, root: AbsolutePath, git: Git): Promise<Catalog> {
  const branches = await checkouts(root, git)
  const catalog: Catalog = {
    ...{ records: new Map(), branches, invalid: 0 },
    ...{ conflicts: new Set(), copied: new Set(), unreadable: new Set() }
  }
  // Erst die geöffnete Arbeitskopie, dann weitere bestätigte Quellen. Keine Pfade aus den Metadaten.
  await collect(files, root, catalog)
  const others = [...new Set(branches.values())].filter((path) => path !== root)
  for (let i = 0; i < others.length; i += 4)
    await Promise.all(others.slice(i, i + 4).map((other) => collect(files, other, catalog)))
  catalog.invalid += catalog.conflicts.size
  // Die lesbare Kopie kann älter sein und etwa eine Kopplung nicht kennen: Sie gilt nicht. Gezählt ist die Datei schon.
  for (const id of catalog.unreadable) if (catalog.records.has(id)) catalog.conflicts.add(id)
  return catalog
}

function failure(reason: string): PrResult<PullRequest> {
  return { reason: reason === 'exists' || reason === 'changed' ? 'stale' : 'unavailable' }
}
export async function persist(
  files: Files,
  root: AbsolutePath,
  item: PullRequest,
  original?: Source
): Promise<PrResult<PullRequest>> {
  const path = original?.path ?? childEntry(directory, item.id + '.md')
  const text = writeRecord(item, original)
  // Eine Akte, die sich nicht wieder läse, verschwände aus der Liste, etwa mit einem Kopf über der Grenze.
  if (!path || !parseRecord(text)) return { reason: 'invalid' }
  if (!original) {
    const made = await files.makeFolder(root, directory, { parents: true })
    if (typeof made !== 'string') return { reason: 'unavailable' }
  }
  const result = await files.writeText(root, path, text, original ? { version: original.version } : 'absent')
  if ('reason' in result) return failure(result.reason)
  return { value: item }
}

/** Lokale, konfliktfreie PR-Dateien für die Projektkarte. Keine Projektbindung, kein Netz. */
export async function projectPullRequests(files: Files, root: AbsolutePath, git: Git) {
  const catalog = await scan(files, root, git)
  return [...catalog.records.values()].filter(({ item }) => !catalog.conflicts.has(item.id)).map(({ item }) => item)
}
