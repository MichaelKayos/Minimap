import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { parseWorktreeList } from '../../shared/git/worktree-output'
import type { PrResult, PullRequest } from '../../shared/pull-requests'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Git } from '../ports/git'
import { parseRecord, writeRecord, type RecordContent } from './records'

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

async function readSource(files: Files, root: AbsolutePath, path: EntryPath, name: string) {
  const read = await files.readText(root, path, { maxBytes: 1024 * 1024 })
  if ('reason' in read) return
  const content = parseRecord(read.text)
  if (!content || name !== content.item.id + '.md') return
  return { ...content, root, path, version: read.version }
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
    if (!path || file.kind !== 'file') {
      catalog.invalid++
      continue
    }
    const source = await readSource(files, root, path, file.name)
    if (source) addSource(catalog, source)
    else catalog.invalid++
  }
}

export async function scan(files: Files, root: AbsolutePath, git: Git): Promise<Catalog> {
  const branches = await checkouts(root, git)
  const catalog: Catalog = { records: new Map(), branches, invalid: 0, conflicts: new Set() }
  // Erst die geöffnete Arbeitskopie, dann weitere bestätigte Quellen. Keine Pfade aus den Metadaten.
  await collect(files, root, catalog)
  const others = [...new Set(branches.values())].filter((path) => path !== root)
  for (let i = 0; i < others.length; i += 4)
    await Promise.all(others.slice(i, i + 4).map((other) => collect(files, other, catalog)))
  catalog.invalid += catalog.conflicts.size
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
  if (!path) return { reason: 'invalid' }
  if (!original) {
    const made = await files.makeFolder(root, directory, { parents: true })
    if (typeof made !== 'string') return { reason: 'unavailable' }
  }
  const result = await files.writeText(
    root,
    path,
    writeRecord(item, original),
    original ? { version: original.version } : 'absent'
  )
  if ('reason' in result) return failure(result.reason)
  return { value: item }
}
