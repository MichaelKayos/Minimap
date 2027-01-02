/** Ein gemeinsamer Markdown-Index je Umgebung. Nur der Dienst sieht alle Dokumente, jeder Aufrufer bekommt seine Auswahl. */
import { join } from 'node:path'
import ignore, { type Ignore } from 'ignore'
import { BACKLOG_FOLDER } from '../../shared/azure-devops/connection'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { isOwner } from '../../shared/agent-api/caller'
import type { ServiceViewer, SharedService } from '../ports/environment-services'
import type { MarkdownIndex } from '../ports/markdown-index'
import { linksOf, type Snapshot, type Visibility } from './markdown-links'
import type { EnvironmentFiles, FolderEntry } from '../ports/environment-files'
import type { referencesOf } from './markdown-references'

type Document = ReturnType<typeof referencesOf>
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

/** Nur Namen und Überschriften übertragen, nie die Linkliste oder Datei-Inhalte. */
function suggestionsOf(snapshot: Snapshot, visibility?: Visibility) {
  let remaining = 10000
  const documents = snapshot.documents.map(({ path, headings }) => {
    const visible = visibility ? headings.filter((heading) => !visibility.named(heading.text)) : headings
    const labels = visible.slice(0, Math.max(0, remaining)).map((heading) => heading.text)
    remaining -= visible.length
    return { path, headings: labels }
  })
  return { documents, files: [...snapshot.files], truncated: snapshot.truncated || remaining < 0 }
}

const empty: Snapshot = { documents: [], files: [], truncated: true }

interface View {
  snapshot: Snapshot
  visibility?: Visibility
}

/** Erst beim Nachschlagen starten, ohne eigene Wächter oder Zeitgeber. */
export const createMarkdownIndexes =
  ({ files }: { files: EnvironmentFiles }) =>
  (root: AbsolutePath): SharedService<MarkdownIndex> => {
    const controller = new AbortController()
    const { signal } = controller
    let cache = new Map<EntryPath, Cached>()
    let running: Promise<Snapshot> | undefined

    function read() {
      running ??= scan(files, root, cache, signal)
        .then(({ next, filePaths, truncated }) => {
          if (signal.aborted) return empty
          cache = next
          return { documents: Array.from(next.values(), (item) => item.document), files: filePaths, truncated }
        })
        .finally(() => {
          running = undefined
        })
      return running
    }

    async function visible(caller: ServiceViewer): Promise<View> {
      if (signal.aborted) return { snapshot: empty }
      const snapshot = await read()
      if (signal.aborted) return { snapshot: empty }
      const dataFolder = files.dataFolder?.explorer ?? files.dataFolder
      if (!dataFolder || isOwner(caller)) return { snapshot }
      // Der Scan folgt keinen Verweisen. Linkziele können dagegen selbst Verweise sein.
      const [closed, named, credentials] = await Promise.all([
        dataFolder.closedUnder(root, caller),
        dataFolder.namedIn([root], caller),
        // Auch untergeordnete Checkouts haben ihre eigene Wurzel für die Liste der Zugangsdaten.
        dataFolder.credentialsIn(root, caller, { projects: [root] })
      ])
      if (signal.aborted) return { snapshot: empty }
      const documents: Document[] = []
      const hidden: EntryPath[] = []
      for (const doc of snapshot.documents) {
        if (closed(doc.path)) hidden.push(doc.path)
        else if (!(await credentials(doc.path))) documents.push(doc)
        if (signal.aborted) return { snapshot: empty }
      }
      return {
        snapshot: { documents, files: snapshot.files.filter((file) => !closed(file)), truncated: snapshot.truncated },
        visibility: { closed: (path) => dataFolder.closed(join(root, path), caller), named, signal, hidden }
      }
    }

    return {
      for(caller) {
        return {
          async suggestions() {
            const { snapshot, visibility } = await visible(caller)
            return suggestionsOf(snapshot, visibility)
          },
          async links(path) {
            const { snapshot, visibility } = await visible(caller)
            return linksOf(path, snapshot, visibility)
          }
        }
      },
      dispose() {
        controller.abort()
        cache.clear()
        running = undefined
      }
    }
  }
