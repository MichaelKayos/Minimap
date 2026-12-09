import { basename, extname } from 'node:path'
import type { SystemHost } from '../system-host'
import { messages } from '../../shared/i18n/current'
import type { Page } from '../ports/page'
import type { PlatformId } from '../ports/host-platform'
import { resolveEntry, statOfEntry } from './entries'
import type { EnvironmentFiles } from '../ports/environment-files'

/**
 * Endungen, die „Im Standardprogramm öffnen“ ohne Rückfrage öffnet (A11): Dokumente,
 * Bilder, Medien, Archive. Alles andere kann ein Programm starten (`.hta`, `.wsf`,
 * `.url`, `.py`, `.command`, Dateien ohne Endung …) und öffnet erst nach einer Rückfrage.
 * Eine Liste der harmlosen Arten statt einer der gefährlichen: Die zweite wird nie vollständig.
 */
const documentExtensions: ReadonlySet<string> = new Set([
  // Text und Daten
  '.txt', '.md', '.markdown', '.rst', '.log', '.csv', '.tsv', '.json', '.jsonl', '.yaml', '.yml',
  '.toml', '.ini', '.xml', '.rtf',
  // Dokumente (ohne Makro-Varianten wie .docm)
  '.pdf', '.epub', '.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp', '.pages', '.numbers', '.key',
  // Bilder
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg', '.ico', '.tif', '.tiff', '.heic', '.avif',
  // Ton und Video
  '.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.mp4', '.mov', '.webm', '.mkv', '.avi',
  // Archive (öffnen sich zum Ansehen)
  '.zip'
])

/**
 * Startet eine Datei mit gesetztem Ausführungsrecht beim Öffnen ein Programm?
 * Unter macOS ja (Terminal führt sie aus), unter Windows zählt nur die Endung.
 */
const executableBitRuns: Record<PlatformId, boolean> = { win32: false, darwin: true, linux: true }

/** Was über ein Ziel des Öffnens bekannt ist. */
export interface OpenTarget {
  path: string
  folder: boolean
  executable: boolean
}

/** Kann das Öffnen dieses Eintrags ein Programm starten? Verweis und Ziel zählen beide. */
export function startsProgram(host: PlatformId, ...targets: (OpenTarget | undefined)[]): boolean {
  return targets.some((target) => {
    if (!target) return false
    const extension = extname(target.path).toLowerCase()
    // Ordner öffnen im Datei-Explorer oder Finder. Ordner mit Endung (`.app`, `.workflow`) sind Programme.
    if (target.folder) return extension !== ''
    if (!documentExtensions.has(extension)) return true
    return executableBitRuns[host] && target.executable
  })
}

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
  environmentPath: string,
  entry: unknown,
  asking: Page | null
): Promise<string | undefined> {
  if (typeof entry !== 'string') return messages().failures.explorer.outside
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
