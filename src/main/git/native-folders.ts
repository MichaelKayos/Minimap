import { createHash } from 'node:crypto'
import { gitFolder } from '../../shared/git/worktrees'
import type { AbsolutePath } from '../../shared/brands'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { Disposable } from '../ports/disposable'
import type { NativeFolders } from '../ports/native-folders'
import type { WorktreeFiles } from '../ports/git-files'

interface Sources extends Pick<WorktreeFiles, 'directoryId' | 'realPath'> {
  platform: PathPlatform
  linked(root: string): Promise<string[]>
  reserve(path: string): Disposable | undefined
  occupied(root: AbsolutePath): Promise<(path: string) => boolean>
}

// Nur der Hauptprozess führt einen Schlüssel wieder auf einen frisch geprüften Ordner zurück.
export function createNativeFolders(sources: Sources): NativeFolders {
  const writers = new Set<string>()
  const writing = (folder: string) => [...writers].some((path) => sameFolder(path, folder, sources.platform))

  async function identify(root: AbsolutePath, path: string) {
    const real = await sources.realPath(path)
    if (!real || !sameFolder(real, path, sources.platform)) return
    const identity = await sources.directoryId(real)
    if (!identity) return
    const key = createHash('sha256')
      .update(JSON.stringify([root, real, identity]))
      .digest('hex')
    return { key, path: gitFolder(real) }
  }
  async function choices(root: AbsolutePath) {
    const main = await identify(root, root)
    if (!main) return []
    const linked = await sources.linked(root)
    const folders = await Promise.all(linked.map((path) => identify(root, path)))
    return [main, ...folders.filter((folder) => folder !== undefined)]
  }
  return {
    async list(root) {
      const folders = await choices(root)
      if (!folders.length) return { reason: 'missing-folder' }
      const occupied = await sources.occupied(root)
      return { value: folders.map((folder) => ({ ...folder, busy: writing(folder.path) || occupied(folder.path) })) }
    },
    async claim(root, key, writer) {
      const folder =
        key === undefined ? await identify(root, root) : (await choices(root)).find((item) => item.key === key)
      if (!folder) return { reason: 'missing-folder' }
      if (writer && (await sources.occupied(root))(folder.path)) return { reason: 'busy' }
      if (writer && writing(folder.path)) return { reason: 'busy' }
      // Dieselbe Sperre wie für Shells. Ab hier darf das Aufräumen nicht mehr beginnen.
      const lease = sources.reserve(folder.path)
      if (!lease) return { reason: 'busy' }
      if (writer) writers.add(folder.path)
      let held = true
      const dispose = () => {
        if (!held) return
        held = false
        if (writer) writers.delete(folder.path)
        lease.dispose()
      }
      const check = await identify(root, folder.path)
      if (check?.key !== folder.key) {
        dispose()
        return { reason: 'missing-folder' }
      }
      return { value: { ...folder, dispose } }
    }
  }
}
