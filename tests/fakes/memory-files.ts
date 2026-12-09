/**
 * Dateien der Umgebung im Speicher für Unit-Tests ohne Platte (technik/110). Nur das
 * Lesen ist ausgeführt (`kind`, `list`, `readText`); jede andere Methode wirft, damit
 * ein Test, der mehr braucht, es merkt. Einträge: Pfad relativ zur Umgebung mit `/`
 * und Inhalt als Text; Ordner ergeben sich aus den Pfaden. Übergeben wie der
 * Node-Adapter, etwa `readWorkflow(memoryFiles({ … }), umgebung, root)`.
 */
import { createHash } from 'node:crypto'
import type { EntryKind, EnvironmentFiles, FolderEntry, ReadTextResult, Refused } from '../../src/main/ports/environment-files'

export function memoryFiles(entries: Record<string, string>): EnvironmentFiles {
  const missing: Refused<'missing'> = { reason: 'missing' }
  const folders = new Set<string>([''])
  for (const path of Object.keys(entries)) {
    const parts = path.split('/')
    for (let length = 1; length < parts.length; length++) folders.add(parts.slice(0, length).join('/'))
  }
  const unsupported = (name: string) => (): never => {
    throw new Error(`memoryFiles: ${name} fehlt im Fake.`)
  }
  return {
    async kind(_environment, entry): Promise<EntryKind | Refused> {
      if (folders.has(entry)) return 'folder'
      return entry in entries ? 'file' : missing
    },
    async list(_environment, folder): Promise<FolderEntry[] | Refused> {
      if (!folders.has(folder)) return missing
      const prefix = folder === '' ? '' : `${folder}/`
      const names = new Map<string, EntryKind>()
      for (const path of [...Object.keys(entries), ...folders]) {
        if (!path.startsWith(prefix) || path === prefix.slice(0, -1) || path === '') continue
        const [name, ...rest] = path.slice(prefix.length).split('/')
        if (name) names.set(name, rest.length > 0 || folders.has(path) ? 'folder' : 'file')
      }
      return [...names].map(([name, kind]) => ({ name, kind }))
    },
    async readText(_environment, entry): Promise<ReadTextResult> {
      const text = entries[entry]
      if (text === undefined) return missing
      return { text, version: createHash('sha256').update(text).digest('hex') }
    },
    readBytes: unsupported('readBytes'),
    writeText: unsupported('writeText'),
    update: unsupported('update'),
    createExclusive: unsupported('createExclusive'),
    makeFolder: unsupported('makeFolder'),
    remove: unsupported('remove'),
    probeMove: unsupported('probeMove'),
    stat: unsupported('stat'),
    checkReference: unsupported('checkReference'),
    writing: unsupported('writing'),
    resolve: unsupported('resolve'),
    readTextAt: unsupported('readTextAt'),
    folderAt: unsupported('folderAt'),
    hash: {
      sha1OfBytes: (bytes) => createHash('sha1').update(bytes).digest('hex'),
      sha256OfText: (text) => createHash('sha256').update(text, 'utf8').digest('hex')
    }
  }
}
