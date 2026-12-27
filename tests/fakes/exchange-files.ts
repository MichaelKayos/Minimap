import type { AbsolutePath, EntryPath } from '@src/shared/brands'
import type { ExchangeFiles } from '@src/main/work-contexts'
import type { Resolved } from '@src/main/ports/environment-files'
import type { MemoryFiles } from './memory-files'

/**
 * Dateien der Arbeitskopie: `memoryFiles` mit Ordnern, Auflösen und Verweisen für diesen Test. Ein
 * Ordner entsteht über eine Platzhalterdatei; `links` macht einen Eintrag zu einem Verweis nach draußen.
 */
export function exchangeFiles(
  memory: MemoryFiles,
  links: Set<string>
): ExchangeFiles & { update: MemoryFiles['update'] } {
  const store = memory.contents() as Map<string, Uint8Array>
  const isFolder = (path: string) => [...store.keys()].some((key) => key.startsWith(`${path}/`))
  return {
    readText: memory.readText,
    update: memory.update,
    async makeFolder(_root, entry) {
      store.set(`${entry}/.ordner`, new Uint8Array())
      return 'created'
    },
    async resolve(root, entry): Promise<Resolved> {
      const path = `${root}/${String(entry)}` as AbsolutePath
      if (links.has(String(entry)))
        return { kind: 'entry', path, target: '/anderswo/datei.md' as AbsolutePath, entry: entry as EntryPath }
      if (store.has(String(entry))) return { kind: 'entry', path, target: path, entry: entry as EntryPath }
      const folder = String(entry).split('/').slice(0, -1).join('/')
      return isFolder(folder) ? { kind: 'absent', path } : { kind: 'unreachable', reason: 'missing' }
    }
  }
}
