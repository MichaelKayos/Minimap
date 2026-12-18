import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { basename } from 'node:path'
import type { SystemHost } from '../host'
import { messages } from '../../shared/i18n/current'
import type { WindowConnection } from '../ports/connection'
import type { PlatformId } from '../ports/host-platform'
import { startsProgram, type OpenTarget } from '../../shared/explorer/explorer-open'
import { resolveEntry, statOfEntry } from './entries'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Die Antworten der Rückfrage, in der Reihenfolge der Knöpfe. „Im Ordner zeigen“ ist die Vorgabe. */
const SHOW_IN_FOLDER = 0
const OPEN = 1
const CANCEL = 2

/** Was das Öffnen braucht: Dateien der Umgebung, das System und seine Dialoge und Shell. */
export interface OpenEntryParts {
  files: EnvironmentFiles
  host: PlatformId
  system: Pick<SystemHost, 'dialog' | 'shell'>
}

/**
 * Öffnet den Eintrag im Standardprogramm. Der Pfad wird dabei neu geprüft; das
 * Ziel eines Verweises nach außen öffnet die App nicht. Kann das Öffnen ein
 * Programm starten, fragt die App vorher mit einem Dialog des Systems. Gibt zurück,
 * warum es nicht ging.
 */
export async function openEntry(
  { files, host, system }: OpenEntryParts,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  asking: WindowConnection | null
): Promise<string | undefined> {
  const found = await resolveEntry(files, environmentPath, entry)
  const target = found?.target
  const info = target === undefined ? undefined : await statOfEntry(files, environmentPath, entry)
  if (!found || !target || !info || 'reason' in info) return messages().failures.explorer.outside
  const opened: OpenTarget = { path: target, folder: info.kind === 'folder', executable: info.executable }
  // Der Verweis selbst zählt mit seiner Endung, Art und Rechte sind die des Ziels.
  if (startsProgram(host, { ...opened, path: found.path }, opened)) {
    const text = messages().dialogs.runProgram
    const answer = await system.dialog.message(asking, {
      kind: 'warning',
      message: text.question(basename(found.path)),
      detail: text.detail,
      buttons: [text.showInFolder[host], text.open, text.cancel],
      defaultId: SHOW_IN_FOLDER,
      cancelId: CANCEL
    })
    if (answer === SHOW_IN_FOLDER) system.shell.reveal(found.path)
    if (answer !== OPEN) return undefined
  }
  return (await system.shell.openPath(target)) ?? undefined
}
