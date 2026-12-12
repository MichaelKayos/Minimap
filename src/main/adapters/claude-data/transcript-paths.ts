import { lstat, open, readdir } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { asObject } from '../../../shared/util/as-object'
import type { SessionId } from '../../../shared/brands'

/** Eine Fortsetzung kann das SDK aus der Liste ausblenden, aus der Einzelabfrage aber nicht. */
async function noContinuation(file: string): Promise<boolean> {
  const handle = await open(file, 'r')
  try {
    const { size } = await handle.stat()
    const length = Math.min(size, 64 * 1024)
    const tail = Buffer.alloc(length)
    const { bytesRead } = await handle.read(tail, 0, length, size - length)
    return bytesRead === length && !tail.includes('"continued-in"')
  } finally {
    await handle.close()
  }
}

/** Auch ein noch nicht gemeldetes zweites Transkript schließt die Einzelabfrage aus. */
async function unique(projects: string, file: string): Promise<boolean> {
  const folders = await readdir(projects, { withFileTypes: true })
  const matches = await Promise.all(
    folders
      .filter((folder) => folder.isDirectory() || folder.isSymbolicLink())
      .map(async (folder) => {
        const candidate = join(projects, folder.name, basename(file))
        const found = await lstat(candidate).catch((error: unknown) => {
          if (asObject(error)['code'] === 'ENOENT') return undefined
          throw error
        })
        if (!found) return undefined
        return folder.isDirectory() && found.isFile() ? candidate : false
      })
  )
  const present = matches.filter((path) => path !== undefined)
  return present.length === 1 && present[0] === file
}

/**
 * Das SDK listet jede ID nur einmal, auch wenn ihre Dateien in mehreren
 * Projekten liegen. Die Liste nimmt den jüngsten Stand, die Einzelabfrage
 * den ersten Treffer. Bei mehreren Pfaden entscheidet darum immer die Liste.
 */
export function transcriptPaths(projects: string) {
  const current = new Map<SessionId, string>()
  const variants = new Map<SessionId, Map<string, number>>()
  const ambiguous = (id: SessionId) => (variants.get(id)?.size ?? 0) > 1

  function select(id: SessionId, files: Map<string, number>): void {
    const newest = [...files].sort((a, b) => b[1] - a[1])[0]
    if (newest) {
      current.set(id, newest[0])
      variants.set(id, files)
    } else {
      current.delete(id)
      variants.delete(id)
    }
  }

  return {
    current,
    ambiguous,
    record(id: SessionId, file: string, mtime: number): void {
      const files = variants.get(id) ?? new Map<string, number>()
      select(id, files.set(file, mtime))
    },
    remove(id: SessionId, file: string): void {
      const files = variants.get(id)
      if (files?.delete(file)) select(id, files)
    },
    async canReadSingle(id: SessionId): Promise<boolean> {
      const file = current.get(id)
      if (!file || ambiguous(id)) return false
      try {
        return (
          (await unique(projects, file)) && (await noContinuation(file)) && current.get(id) === file && !ambiguous(id)
        )
      } catch {
        return false
      }
    }
  }
}
