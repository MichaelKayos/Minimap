/** Der Port „Ordner eines Kontos“ im Speicher (mehrere-konten/02): Ordner, andere Einträge und Verweise. */
import type { AccountFolders } from '@src/main/ports/account-folders'

export function memoryAccountFolders(
  existing: readonly string[] = [],
  {
    links = {},
    other = [],
    full = false,
    home = '/heim'
  }: { links?: Record<string, string>; other?: string[]; full?: boolean; home?: string } = {}
) {
  const found = new Set(existing)
  const created: string[] = []
  const folders: AccountFolders = {
    home: () => home,
    real: async (path) => links[path] ?? path,
    kind: async (path) => (other.includes(path) ? 'other' : found.has(links[path] ?? path) ? 'folder' : 'missing'),
    async create(path) {
      if (full) return { reason: 'failed' }
      found.add(path)
      created.push(path)
      return { created: true }
    }
  }
  return { folders, created }
}
