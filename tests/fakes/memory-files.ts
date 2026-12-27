/**
 * Dateien der Umgebung im Speicher für Unit-Tests ohne Platte (architecture/53). Ausgeführt
 * sind `kind`, `list`, `readText`, `readBytes`, `writeText`, `update`, `stat`, `createExclusive`,
 * `makeFolder`, `remove` und `removeEmptyFolder` (dasselbe `update` wie im Node-Adapter,
 * `adapters/node-files/update.ts`), dazu `resolve` ohne Verweise und `readLines`; jede andere Methode wirft, damit ein
 * Test, der mehr braucht, es merkt. Diese Methoden bestehen dieselbe Konformitätssuite
 * wie der Node-Adapter (`tests/files/conformance.ts`, architecture/90). Einträge: Pfad
 * relativ zur Umgebung mit `/` und Inhalt als Text oder Bytes; Ordner ergeben sich aus
 * den Pfaden, dazu leere Ordner aus `folders` und aus `makeFolder` (workflows/31). Verweise kennt der Fake nicht; schreibgeschützt ist nur, was `readOnly` nennt. Übergeben wie der
 * Node-Adapter, etwa `readWorkflow(memoryFiles({ … }), umgebung, root)`.
 */
import { absolutePath, entryPath, type AbsolutePath, type EntryPath } from '@src/shared/brands'
import { sha1OfBytes, sha256OfBytes, sha256OfText } from '../../src/main/adapters/node-hash'
import { LINES_BYTES } from '../../src/main/adapters/node-files/read-lines'
import { updateText } from '../../src/main/adapters/node-files/update'
import { decodeText } from '../../src/shared/text-shape'
import type {
  EntryKind,
  EntryStat,
  EnvironmentFiles,
  FolderEntry,
  ReadLinesResult,
  ReadTextResult,
  Refused,
  UpdateChange,
  UpdateOptions,
  WriteExpectation,
  WriteTextResult
} from '../../src/main/ports/environment-files'

/** Die Methoden, die `memoryFiles` ausführt. */
export const MEMORY_FILES_METHODS = [
  'kind',
  'list',
  'readText',
  'readBytes',
  'writeText',
  'update',
  'stat',
  'createExclusive',
  'makeFolder',
  'remove',
  'removeEmptyFolder'
] as const

/** `EnvironmentFiles` im Speicher, dazu der Inhalt zum Nachsehen (Pfad → Bytes). */
export interface MemoryFiles extends EnvironmentFiles {
  contents(): ReadonlyMap<string, Uint8Array>
  /** Die Ordner, die es ohne Datei darin gibt oder gab (angelegt, geleert); Ordner mit Dateien ergeben sich aus `contents`. */
  folders(): ReadonlySet<string>
}

/** So groß darf ein Text ohne `maxBytes` sein, wie im Node-Adapter. */
const TEXT_BYTES = 1_000_000

const encoder = new TextEncoder()

/** Der Eintrag als Pfad mit `/`, ohne `.` und `..`; `undefined`, wenn er aus der Umgebung hinausführt. */
function normalized(entry: string): string | undefined {
  if (entry.startsWith('/') || /^[a-zA-Z]:/.test(entry) || entry.includes('\\')) return undefined
  const parts: string[] = []
  for (const part of entry.split('/')) {
    if (part === '' || part === '.') continue
    if (part !== '..') parts.push(part)
    else if (parts.pop() === undefined) return undefined
  }
  return parts.join('/')
}

const parentOf = (path: string): string => path.split('/').slice(0, -1).join('/')

/**
 * `readOnly`: Pfade der Dateien, die schreibgeschützt sind (für `stat` und damit `update`).
 * `emptyFolders`: Ordner, die es auch ohne Datei darin gibt.
 */
export function memoryFiles(
  entries: Record<string, string | Uint8Array>,
  readOnly: readonly string[] = [],
  emptyFolders: readonly string[] = []
): MemoryFiles {
  const missing: Refused<'missing'> = { reason: 'missing' }
  const outside: Refused<'outside'> = { reason: 'outside' }
  const files = new Map<string, Uint8Array>(
    Object.entries(entries).map(([path, data]) => [path, typeof data === 'string' ? encoder.encode(data) : data])
  )
  /** Wie oft eine Datei geschrieben wurde: ihr Stempel für `list(…, { stamps: true })`. */
  const generations = new Map<string, number>()
  /** Ordner ohne eigene Datei; ihre Eltern gelten mit (`isFolder`). */
  const folders = new Set<string>(emptyFolders)
  const below = (path: string, keys: Iterable<string>) => [...keys].some((key) => key.startsWith(`${path}/`))
  const isFolder = (path: string): boolean =>
    path === '' || folders.has(path) || below(path, files.keys()) || below(path, folders)
  /** Nach dem Löschen bleibt der Ordner darüber stehen, wie auf der Platte. */
  const keepParent = (path: string) => {
    const parent = parentOf(path)
    if (parent) folders.add(parent)
  }
  /** Warum `writeText` an `path` nicht schreibt, wie auf der Platte. */
  const refusalOf = (
    path: string,
    expect: WriteExpectation
  ): Refused<'exists' | 'not-a-file' | 'changed'> | undefined => {
    const current = files.get(path)
    // Wie `link` auf der Platte: Anlegen scheitert an allem, was dort liegt, auch an einem Ordner.
    if (expect === 'absent') return current !== undefined || isFolder(path) ? { reason: 'exists' } : undefined
    if (isFolder(path)) return { reason: 'not-a-file' }
    if (expect === 'any') return undefined
    return current !== undefined && sha256OfBytes(current) === expect.version ? undefined : { reason: 'changed' }
  }
  const removeFile = (path: string, expect: { version: string } | undefined): 'removed' | Refused => {
    const data = files.get(path)
    if (data && expect && sha256OfBytes(data) !== expect.version) return { reason: 'changed' }
    files.delete(path)
    keepParent(path)
    return 'removed'
  }
  const removeFolder = (path: string): 'removed' => {
    for (const key of [...files.keys()]) if (key.startsWith(`${path}/`)) files.delete(key)
    for (const key of [...folders]) if (key === path || key.startsWith(`${path}/`)) folders.delete(key)
    keepParent(path)
    return 'removed'
  }
  const unsupported = (name: string) => (): never => {
    throw new Error(`memoryFiles: ${name} fehlt im Fake.`)
  }
  const self: MemoryFiles = {
    async kind(_environment, entry): Promise<EntryKind | Refused> {
      const path = normalized(entry)
      if (path === undefined) return outside
      if (isFolder(path)) return 'folder'
      return files.has(path) ? 'file' : missing
    },
    async list(_environment, folder, options): Promise<FolderEntry[] | Refused> {
      const path = normalized(folder)
      if (path === undefined) return outside
      if (files.has(path)) return { reason: 'not-a-file' }
      if (!isFolder(path)) return missing
      const prefix = path === '' ? '' : `${path}/`
      const names = new Map<string, EntryKind>()
      for (const file of files.keys()) {
        if (!file.startsWith(prefix)) continue
        const [name, ...rest] = file.slice(prefix.length).split('/')
        if (name) names.set(name, rest.length > 0 ? 'folder' : 'file')
      }
      return [...names].map(([name, kind]) =>
        options?.stamps && kind === 'file'
          ? { name, kind, stamp: `g${generations.get(`${prefix}${name}`) ?? 0}` }
          : { name, kind }
      )
    },
    async readText(_environment, entry, options = {}): Promise<ReadTextResult> {
      const path = normalized(entry)
      if (!path) return outside
      if (isFolder(path)) return { reason: 'not-a-file' }
      const data = files.get(path)
      if (data === undefined) return missing
      if (data.length > (options.maxBytes ?? TEXT_BYTES)) return { reason: 'too-large' }
      const text = decodeText(data)
      return text === undefined ? { reason: 'not-text' } : { text, version: sha256OfBytes(data) }
    },
    // Wie der Node-Adapter, aber aus dem ganzen Text; außerhalb der Konformitätssuite (`MEMORY_FILES_METHODS`).
    async readLines(environment, entry, { from, count }, options = {}): Promise<ReadLinesResult> {
      const read = await self.readText(environment, entry, { maxBytes: options.maxBytes ?? LINES_BYTES })
      if ('reason' in read) return read
      const all = read.text === '' ? [] : read.text.split(/\r?\n/)
      if (all.length > 1 && all.at(-1) === '') all.pop()
      const to = from - 1 + count
      return { lines: all.slice(from - 1, to), more: all.length > to, total: all.length }
    },
    async writeText(_environment, entry, text, expect: WriteExpectation): Promise<WriteTextResult> {
      const path = normalized(entry)
      if (!path) return outside
      if (!isFolder(parentOf(path))) return missing
      const refused = refusalOf(path, expect)
      if (refused) return refused
      files.set(path, encoder.encode(text))
      generations.set(path, (generations.get(path) ?? 0) + 1)
      return { version: sha256OfText(text) }
    },
    async stat(_environment, entry): Promise<EntryStat | Refused> {
      const path = normalized(entry)
      if (path === undefined) return outside
      if (isFolder(path))
        return { kind: 'folder', identity: path, stamp: path, modifiedAt: 0, executable: false, writable: true }
      if (!files.has(path)) return missing
      return {
        kind: 'file',
        identity: path,
        stamp: `g${generations.get(path) ?? 0}`,
        modifiedAt: generations.get(path) ?? 0,
        executable: false,
        writable: !readOnly.includes(path)
      }
    },
    update(environment: AbsolutePath, entry: EntryPath, change: UpdateChange<string>, options?: UpdateOptions) {
      return updateText(self, environment, entry, change, options)
    },
    async readBytes(_environment, entry, limit, options) {
      const path = normalized(entry)
      if (!path) return outside
      if (isFolder(path)) return { reason: 'not-a-file' }
      const data = files.get(path)
      if (data === undefined) return missing
      if (options?.mode === 'start') {
        const part = data.slice(0, limit)
        return part.length === data.length
          ? { data: part, size: data.length, version: sha256OfBytes(data) }
          : { data: part, size: data.length }
      }
      if (data.length > limit) return { reason: 'too-large' }
      return { data: data.slice(), size: data.length, version: sha256OfBytes(data) }
    },
    async createExclusive(_environment, entry, data) {
      const path = normalized(entry)
      if (!path) return outside
      if (!isFolder(parentOf(path))) return missing
      if (files.has(path) || isFolder(path)) return { reason: 'exists' }
      const bytes = typeof data === 'string' ? encoder.encode(data) : data.slice()
      files.set(path, bytes)
      return { version: sha256OfBytes(bytes) }
    },
    async makeFolder(_environment, entry, options) {
      const path = normalized(entry)
      if (!path) return path === '' ? 'exists' : outside
      if (files.has(path) || isFolder(path)) return 'exists'
      const parts = path.split('/')
      const ancestors = parts.slice(0, -1).map((_, at) => parts.slice(0, at + 1).join('/'))
      if (ancestors.some((ancestor) => files.has(ancestor))) return { reason: 'not-a-file' }
      if (!options?.parents && !isFolder(parentOf(path))) return missing
      folders.add(path)
      return 'created'
    },
    async remove(_environment, entry, options) {
      const path = normalized(entry)
      if (!path) return outside
      if (files.has(path)) return removeFile(path, options?.expect)
      if (!isFolder(path)) return missing
      return options?.recursive ? removeFolder(path) : { reason: 'not-a-file' }
    },
    async removeEmptyFolder(_environment, entry) {
      const path = normalized(entry)
      if (!path) return outside
      if (files.has(path)) return { reason: 'not-a-file' }
      if (!isFolder(path)) return missing
      if (below(path, files.keys()) || below(path, folders)) return { reason: 'exists' }
      folders.delete(path)
      keepParent(path)
      return 'removed'
    },
    probeMove: unsupported('probeMove'),
    checkReference: unsupported('checkReference'),
    writing: unsupported('writing'),
    // Ohne Verweise ist das Ziel der Eintrag selbst; außerhalb der Konformitätssuite (`MEMORY_FILES_METHODS`).
    async resolve(environment, entry) {
      const path = typeof entry === 'string' ? normalized(entry) : undefined
      if (!path) return { kind: 'outside' }
      const at = absolutePath(`${environment.replace(/\/+$/, '')}/${path}`)
      if (!files.has(path) && !isFolder(path)) return { kind: 'absent', path: at }
      return { kind: 'entry', path: at, target: at, entry: entryPath(path) }
    },
    readTextAt: unsupported('readTextAt'),
    folderAt: unsupported('folderAt'),
    hash: { sha1OfBytes, sha256OfText },
    contents: () => files,
    folders: () => folders
  }
  return self
}
