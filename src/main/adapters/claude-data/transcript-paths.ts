import type { HistoryRead } from '../../ports/agent-session-data'
import { lstat, open, readdir, type FileHandle } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { asObject } from '../../../shared/util/as-object'
import type { BigIntStats } from 'node:fs'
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
export async function uniqueTranscript(projects: string, name: string): Promise<string | undefined> {
  if (name !== basename(name) || !name.endsWith('.jsonl')) return undefined
  const folders = await readdir(projects, { withFileTypes: true })
  const matches = await Promise.all(
    folders
      .filter((folder) => folder.isDirectory() || folder.isSymbolicLink())
      .map(async (folder) => {
        const candidate = join(projects, folder.name, name)
        const found = await lstat(candidate).catch((error: unknown) => {
          if (asObject(error)['code'] === 'ENOENT') return undefined
          throw error
        })
        if (!found) return undefined
        return folder.isDirectory() && found.isFile() ? candidate : false
      })
  )
  const present = matches.filter((path) => path !== undefined)
  return present.length === 1 && typeof present[0] === 'string' ? present[0] : undefined
}

async function unique(projects: string, file: string): Promise<boolean> {
  return (await uniqueTranscript(projects, basename(file))) === file
}

function mark(stats: BigIntStats): string {
  return [stats.dev, stats.ino, stats.size, stats.mtimeNs, stats.ctimeNs].join(':')
}

/** Nur eine unveränderte, eindeutige Datei darf den Verlauf liefern. */
async function sameFile(projects: string, file: string, before: string): Promise<boolean> {
  try {
    return (await unique(projects, file)) && mark(await lstat(file, { bigint: true })) === before
  } catch {
    return false
  }
}

/**
 * Das SDK lässt etwa Sidechains weg, bevor es jede ID einmal nennt. Bei
 * mehreren Pfaden ist darum keiner davon sicher der gelisteten ID zuzuordnen.
 */
export function transcriptPaths(projects: string) {
  const current = new Map<SessionId, string>()
  const variants = new Map<SessionId, Set<string>>()
  const ambiguous = (id: SessionId) => (variants.get(id)?.size ?? 0) > 1

  function select(id: SessionId, files: Set<string>): void {
    if (files.size === 1) current.set(id, [...files][0]!)
    else current.delete(id)
    if (files.size) variants.set(id, files)
    else variants.delete(id)
  }

  return {
    current,
    ambiguous,
    record(id: SessionId, file: string): void {
      const files = variants.get(id) ?? new Set<string>()
      select(id, files.add(file))
    },
    remove(id: SessionId, file: string): void {
      const files = variants.get(id)
      if (files?.delete(file)) select(id, files)
    },
    // Die Datei steht vor der Freigabe fest. Ein Austausch oder eine zweite
    // Datei während der Prüfung oder des Lesens lässt keinen Inhalt durch.
    async history(
      id: SessionId,
      authorize: (() => Promise<boolean>) | undefined,
      read: (file: string, handle: FileHandle, version: string) => Promise<HistoryRead>
    ): Promise<HistoryRead> {
      const file = current.get(id)
      if (!file || !(await unique(projects, file).catch(() => false))) return { reason: 'missing' }
      const handle = await open(file, 'r').catch(() => undefined)
      if (!handle) return { reason: 'unreadable' }
      try {
        const before = await handle.stat({ bigint: true }).then(mark, () => undefined)
        if (!before) return { reason: 'unreadable' }
        if (authorize && !(await authorize())) return { reason: 'denied' }
        if (current.get(id) !== file || !(await sameFile(projects, file, before))) return { reason: 'changed' }
        const result = await read(file, handle, before)
        return current.get(id) === file && (await sameFile(projects, file, before)) ? result : { reason: 'changed' }
      } finally {
        await handle.close()
      }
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
