import { basename, extname } from 'node:path'
import { BrowserWindow, shell, type WebContents } from 'electron'
import { showMessage } from '../message-box'
import { messages } from '../../shared/i18n/current'
import type { PlatformId } from '../ports/host-platform'
import { resolveEntry } from './entries'

/**
 * Endungen, bei denen „Im Standardprogramm öffnen“ ein Programm startet (A11).
 * Werte je System, keine Weiche im Ablauf.
 */
export const programExtensions: Record<PlatformId, ReadonlySet<string>> = {
  win32: new Set(['.exe', '.bat', '.cmd', '.com', '.lnk', '.js', '.vbs', '.ps1', '.msi', '.scr']),
  darwin: new Set(['.command', '.app', '.sh'])
}

/** Startet das Öffnen dieses Eintrags ein Programm? Verweis und Ziel zählen beide. */
export function startsProgram(host: PlatformId, ...paths: (string | undefined)[]): boolean {
  return paths.some((path) => !!path && programExtensions[host].has(extname(path).toLowerCase()))
}

/** Die Antworten der Rückfrage, in der Reihenfolge der Knöpfe. „Im Ordner zeigen“ ist die Vorgabe. */
const SHOW_IN_FOLDER = 0
const OPEN = 1
const CANCEL = 2

/**
 * Öffnet den Eintrag im Standardprogramm. Der Pfad wird dabei neu geprüft; das
 * Ziel eines Verweises nach außen öffnet die App nicht. Startet das Öffnen ein
 * Programm, fragt die App vorher mit einem Dialog des Systems. Gibt zurück,
 * warum es nicht ging.
 */
export async function openEntry(
  environmentPath: string,
  entry: unknown,
  host: PlatformId,
  asking: WebContents | null
): Promise<string | undefined> {
  const found = await resolveEntry(environmentPath, entry)
  const target = found?.target
  if (!found || !target) return messages().failures.explorer.outside
  if (startsProgram(host, found.path, target)) {
    const text = messages().dialogs.runProgram
    const window = asking && !asking.isDestroyed() ? BrowserWindow.fromWebContents(asking) : null
    const answer = await showMessage(window, {
      type: 'warning',
      message: text.question(basename(found.path)),
      detail: text.detail,
      buttons: [host === 'darwin' ? text.showInFinder : text.showInExplorer, text.open, text.cancel],
      defaultId: SHOW_IN_FOLDER,
      cancelId: CANCEL,
      noLink: true
    })
    if (answer === SHOW_IN_FOLDER) shell.showItemInFolder(found.path)
    if (answer !== OPEN) return undefined
  }
  return (await shell.openPath(target)) || undefined
}
