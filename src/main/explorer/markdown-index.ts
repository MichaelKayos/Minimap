import ignore, { type Ignore } from 'ignore'
import { BACKLOG_FOLDER } from '../../shared/azure-devops/connection'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { WindowPart, type ConnectionScope } from '../page/connection-scope'
import type { EnvironmentFiles, FolderEntry } from '../ports/environment-files'
import type { referencesOf } from './markdown-references'

type Document = ReturnType<typeof referencesOf>
type Snapshot = { documents: Document[]; files: EntryPath[]; truncated: boolean }
type Cached = { stamp: string | undefined; document: Document; length: number }
type Rules = { base: number; matcher: Ignore }[]
type Folder = { path: EntryPath; rules: Rules }

// Auch ohne .gitignore weder Fremdpakete noch Buildprodukte lesen.
const excluded =
  /^(?:\.git|node_modules|vendor|\.venv|\.next|\.nuxt|build|dist|out|out-e2e|out-e2e-real|target|coverage|artifacts)$/i
/** Ordner der Umgebung, die nur Abbilder enthalten: Reviews und das Backlog aus Azure DevOps (azure-devops/03). */
const copies: readonly string[] = ['.minimap/reviews', BACKLOG_FOLDER]
const leftOut = (path: EntryPath, name: string): boolean => excluded.test(name) || copies.includes(path.toLowerCase())
const maxFolders = 10000
const maxDocuments = 5000
const maxFilePaths = 10000
const maxCharacters = 16000000

function ignored(path: EntryPath, folder: boolean, rules: Rules): boolean {
  const name = folder ? path + '/' : path
  for (const { base, matcher } of rules) {
    const result = matcher.test(name.slice(base))
    if (result.unignored) return false
    if (result.ignored) return true
  }
  return false
}

async function rulesOf(files: EnvironmentFiles, root: AbsolutePath, folder: Folder, entries: FolderEntry[]) {
  if (!entries.some((entry) => entry.kind === 'file' && entry.name === '.gitignore')) return folder.rules
  const read = await files.readText(root, childEntry(folder.path, '.gitignore'))
  if ('reason' in read) return undefined
  return [{ base: folder.path ? folder.path.length + 1 : 0, matcher: ignore().add(read.text) }, ...folder.rules]
}

/** Eine Abfrage gleicht Stempel ab. Nur neue oder geänderte Dokumente werden gelesen.
 * Die neue Karte lässt verschwundene, verschobene und jetzt ignorierte Pfade weg. */
async function scan(
  files: EnvironmentFiles,
  root: AbsolutePath,
  previous: Map<EntryPath, Cached>,
  signal: AbortSignal
) {
  const { createParser, referencesOf } = await import('./markdown-references')
  const parser = createParser()
  const next = new Map<EntryPath, Cached>()
  const filePaths: EntryPath[] = []
  const folders: Folder[] = [{ path: ROOT_ENTRY, rules: [] }]
  let length = 0
  let truncated = false

  async function include(path: EntryPath, stamp: string | undefined) {
    let cached = previous.get(path)
    if (!cached || stamp === undefined || cached.stamp !== stamp) {
      const read = await files.readText(root, path)
      if (signal.aborted) return
      if ('reason' in read) {
        truncated = true
        return
      }
      cached = { stamp, document: referencesOf(parser, path, read.text), length: read.text.length }
    }
    length += cached.length
    next.set(path, cached)
  }

  async function consider(folder: EntryPath, entry: FolderEntry, rules: Rules) {
    const path = childEntry(folder, entry.name)
    if (!path || leftOut(path, entry.name)) return
    if (entry.kind === 'folder') {
      if (ignored(path, true, rules)) return
      if (folders.length < maxFolders) folders.push({ path, rules })
      else truncated = true
    } else if (entry.kind === 'file' && !ignored(path, false, rules)) {
      if (/\.(md|markdown)$/i.test(entry.name)) await include(path, entry.stamp)
      else if (filePaths.length < maxFilePaths) filePaths.push(path)
      else truncated = true
    }
  }

  async function visit(folder: Folder) {
    const entries = await files.list(root, folder.path, { stamps: true })
    if (signal.aborted) return
    if (!Array.isArray(entries)) {
      truncated = true
      return
    }
    const rules = await rulesOf(files, root, folder, entries)
    if (!rules) {
      truncated = true
      return
    }
    for (const entry of entries) {
      if (signal.aborted || full()) return
      await consider(folder.path, entry, rules)
    }
  }

  function full() {
    return next.size >= maxDocuments || length >= maxCharacters
  }

  for (const folder of folders) {
    if (signal.aborted || full()) break
    await visit(folder)
  }
  return { next, filePaths, truncated: truncated || full() }
}

class MarkdownIndex {
  private root?: AbsolutePath
  private cache = new Map<EntryPath, Cached>()
  private running: Promise<Snapshot> | undefined
  private controller = new AbortController()

  read(files: EnvironmentFiles, root: AbsolutePath): Promise<Snapshot> {
    if (this.root !== root) {
      this.dispose()
      this.root = root
      this.controller = new AbortController()
    }
    const { signal } = this.controller
    this.running ??= scan(files, root, this.cache, signal)
      .then(({ next, filePaths, truncated }) => {
        if (signal.aborted) return { documents: [], files: [], truncated: true }
        this.cache = next
        return { documents: Array.from(next.values(), (item) => item.document), files: filePaths, truncated }
      })
      .finally(() => {
        if (!signal.aborted) this.running = undefined
      })
    return this.running
  }

  dispose(): void {
    this.controller.abort()
    this.cache.clear()
    this.running = undefined
  }
}

/** Erst beim Nachschlagen starten, ohne eigene Wächter oder Zeitgeber. */
export function createMarkdownSearch() {
  const indexes = new WindowPart<MarkdownIndex>()
  return async (files: EnvironmentFiles, root: AbsolutePath, scope: ConnectionScope): Promise<Snapshot> => {
    if (!scope.alive) return { documents: [], files: [], truncated: true }
    return indexes.of(scope, () => new MarkdownIndex()).read(files, root)
  }
}
