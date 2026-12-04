import { stat } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import { BrowserWindow, shell, type WebContents } from 'electron'
import { showMessage } from '../message-box'
import { messages } from '../../shared/i18n/current'
import type { PlatformId } from '../ports/host-platform'
import { resolveEntry } from './entries'

/**
 * Endungen, die „Im Standardprogramm öffnen“ ohne Rückfrage öffnet (A11): Dokumente,
 * Bilder, Medien, Archive. Alles andere kann ein Programm starten (`.hta`, `.wsf`,
 * `.url`, `.py`, `.command`, Dateien ohne Endung …) und öffnet erst nach einer Rückfrage.
 * Eine Liste der harmlosen Arten statt einer der gefährlichen: Die zweite wird nie vollständig.
 */
export const documentExtensions: ReadonlySet<string> = new Set([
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
export const executableBitRuns: Record<PlatformId, boolean> = { win32: false, darwin: true }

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

async function describe(path: string): Promise<OpenTarget> {
  const info = await stat(path)
  return { path, folder: info.isDirectory(), executable: (info.mode & 0o111) !== 0 }
}

/** Die Antworten der Rückfrage, in der Reihenfolge der Knöpfe. „Im Ordner zeigen“ ist die Vorgabe. */
const SHOW_IN_FOLDER = 0
const OPEN = 1
const CANCEL = 2

/**
 * Öffnet den Eintrag im Standardprogramm. Der Pfad wird dabei neu geprüft; das
 * Ziel eines Verweises nach außen öffnet die App nicht. Kann das Öffnen ein
 * Programm starten, fragt die App vorher mit einem Dialog des Systems. Gibt zurück,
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
  const opened = await describe(target)
  // Der Verweis selbst zählt mit seiner Endung, Art und Rechte sind die des Ziels.
  if (startsProgram(host, { ...opened, path: found.path }, opened)) {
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
