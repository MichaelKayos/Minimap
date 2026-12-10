/**
 * Beobachtet die Datensätze der Jobs (`jobs/<kurze ID>/state.json`), die
 * Claude bei jedem Wechsel des Zustands schreibt. Die App liest sie hier nicht:
 * Eine Änderung ruft nur die Abfrage des Status früher (sessions/47).
 */
import type { FileWatch, FileWatcher } from '../../ports/file-watcher'
import type { Logger } from '../../ports/logger'
import { join } from 'node:path'
import { watchFolder } from './watch-folder'

/** `<kurze ID>/state.json` */
const isStateFile = (parts: string[]): boolean => parts.length === 2 && parts[1] === 'state.json'

/** Das Promise ist erfüllt, sobald die vorhandenen Dateien erfasst sind. Danach meldet `changed` jede Änderung. */
export function watchJobs(
  claudeDir: string,
  changed: () => void,
  logger: Logger,
  watcher: FileWatcher
): Promise<FileWatch> {
  return watchFolder(
    join(claudeDir, 'jobs'),
    {
      rule: { depth: 1, keep: [{ depth: 1, name: 'state.json' }] },
      update: isStateFile
    },
    changed,
    logger,
    watcher
  )
}
