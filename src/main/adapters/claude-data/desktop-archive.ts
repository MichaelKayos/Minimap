/**
 * Welche Sessions die Claude-Desktop-App als archiviert führt. Ihre Datensätze
 * sind undokumentiert und enthalten Privates: Die App liest daraus nur drei
 * Felder, gibt nichts davon aus und ändert nichts.
 * Siehe `.scratch/sessions/research/session-app/archivierte-sessions.md`.
 */
import { readFileSync } from 'node:fs'
import type { DesktopArchive } from '../../ports/claude-data'
import type { FileWatcher } from '../../ports/file-watcher'
import type { Logger } from '../../ports/logger'
import { watchFolder } from './watch-folder'

interface DesktopRecord {
  cliSessionId?: unknown
  isArchived?: unknown
  archivedInTerminalAtMs?: unknown
}

/** `<UUID>/<UUID>/local_<UUID>.json` */
function isRecordFile(parts: string[]): boolean {
  const name = parts[2] ?? ''
  return parts.length === 3 && name.startsWith('local_') && name.endsWith('.json')
}

/**
 * Die Session, die dieser Datensatz als archiviert führt. Ein kaputter
 * Datensatz sagt nichts.
 */
function archivedSessionOf(file: string): string | undefined {
  try {
    const record = JSON.parse(readFileSync(file, 'utf8')) as DesktopRecord | null
    const archived = record?.isArchived === true || record?.archivedInTerminalAtMs != null
    return archived && typeof record?.cliSessionId === 'string' ? record.cliSessionId : undefined
  } catch {
    // Ohne Meldung: Der Fehlertext von `JSON.parse` zitiert den Inhalt.
    return undefined
  }
}

/**
 * Beginnt zu beobachten. Das Promise ist erfüllt, sobald die vorhandenen
 * Datensätze gelesen sind. Danach meldet `changed`, wenn sich ändert, was
 * archiviert ist.
 */
export async function watchDesktopArchive(
  roots: string[],
  changed: () => void,
  logger: Logger,
  watcher: FileWatcher
): Promise<DesktopArchive> {
  const archives = await Promise.all(roots.map((root) => watchArchiveFolder(root, changed, logger, watcher)))
  return {
    isArchived: (sessionId) => archives.some((archive) => archive.isArchived(sessionId)),
    close: () => {
      for (const archive of archives) archive.close()
    }
  }
}

async function watchArchiveFolder(
  root: string,
  changed: () => void,
  logger: Logger,
  watcher: FileWatcher
): Promise<DesktopArchive> {
  /** Je archivierendem Datensatz die ID seiner Session. */
  const archived = new Map<string, string>()

  const watching = await watchFolder(
    root,
    {
      // <Organisation>/<Konto>/local_<ID>.json
      rule: { depth: 2, keep: [{ depth: 2, suffix: '.json' }] },
      update(parts, file, removed) {
        if (!isRecordFile(parts)) return false
        const before = archived.get(file)
        // Gleich lesen, damit sich zwei Änderungen nicht überholen.
        const now = removed ? undefined : archivedSessionOf(file)
        if (now === before) return false
        if (now === undefined) archived.delete(file)
        else archived.set(file, now)
        return true
      }
    },
    changed,
    logger,
    watcher
  )

  return { isArchived: (sessionId) => [...archived.values()].includes(sessionId), close: () => watching.close() }
}
