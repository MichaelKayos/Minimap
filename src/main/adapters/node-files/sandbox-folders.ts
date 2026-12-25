/** Port `SandboxFolders` mit `node:fs` (ADR 0048). */
import { lstat, mkdir, readdir, realpath, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { absolutePath, type AbsolutePath } from '../../../shared/brands'
import type { SandboxFolders } from '../../ports/sandbox-folders'
import { copyFolder, folderStamp } from './copy-folder'
import { discardFolder, HELD, HELD_PAUSE_MS, pause, refused } from './discard-folder'
import { codeOf } from './write'

const MOVE_TRIES = 10

const notMoved = (error: unknown) => (codeOf(error) === 'EXDEV' ? { reason: 'other-drive' as const } : refused(error))

/** `rename` und die Pause als Schritte, damit ein Test einen gehaltenen Ordner nachstellen kann. */
export function sandboxFolders(
  move: (from: string, to: string) => Promise<void> = rename,
  wait: (ms: number) => Promise<void> = pause
): SandboxFolders {
  const has = (path: string): Promise<boolean> =>
    lstat(path).then(
      () => true,
      (error: unknown) => codeOf(error) !== 'ENOENT'
    )
  async function made(path: string, recursive: boolean): Promise<{ path: AbsolutePath } | ReturnType<typeof refused>> {
    try {
      await mkdir(path, { recursive })
      return { path: absolutePath(recursive ? await realpath(path) : path) }
    } catch (error) {
      return refused(error)
    }
  }
  return {
    resolve: (folder) =>
      realpath(folder).then(
        (path) => absolutePath(path),
        () => undefined
      ),
    ensure: (folder) => made(folder, true),
    create: (parent, name) => made(join(parent, name), false),
    has,
    async kind(path) {
      try {
        const found = await lstat(path)
        if (found.isSymbolicLink()) return 'link'
        return found.isDirectory() ? 'folder' : 'other'
      } catch (error) {
        return codeOf(error) === 'ENOENT' ? 'missing' : refused(error)
      }
    },
    names: (folder) => readdir(folder).catch((error: unknown) => (codeOf(error) === 'ENOENT' ? [] : refused(error))),
    discard: (folder, options) => discardFolder(folder, options),
    async move(folder, parent, name, signal) {
      const target = join(parent, name)
      for (let attempt = 1; ; attempt++) {
        // Unter macOS und Linux ersetzt `rename` einen leeren Ordner; darum vor jedem Versuch nachsehen.
        if (await has(target)) return { reason: 'exists' }
        try {
          await move(folder, target)
          return { path: absolutePath(target) }
        } catch (error) {
          if (signal?.aborted || attempt >= MOVE_TRIES || !HELD.has(codeOf(error) ?? '')) return notMoved(error)
          await wait(HELD_PAUSE_MS)
        }
      }
    },
    async copy(folder, parent, name, signal) {
      const path = absolutePath(join(parent, name))
      const copied = await copyFolder(folder, path, signal)
      return 'reason' in copied ? copied : { path, ...copied }
    },
    stamp: (folder) => folderStamp(folder).catch(() => undefined),
    async remove(folder) {
      try {
        await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: HELD_PAUSE_MS })
        return 'removed'
      } catch (error) {
        return refused(error)
      }
    }
  }
}
