/**
 * Wann das Öffnen eines Eintrags im Standardprogramm ein Programm starten kann
 * (A11). Die Entscheidung liegt hier, der Hauptprozess liefert nur die Fakten
 * (Pfad, Ordner, Ausführungsrecht) und fragt danach, wenn nötig.
 */
import { extensionOf } from '../explorer'
import type { HostInfo } from '../host'

/**
 * Endungen, die „Im Standardprogramm öffnen“ ohne Rückfrage öffnet (A11): Dokumente,
 * Bilder, Medien, Archive. Alles andere kann ein Programm starten (`.hta`, `.wsf`,
 * `.url`, `.py`, `.command`, Dateien ohne Endung …) und öffnet erst nach einer Rückfrage.
 * Eine Liste der harmlosen Arten statt einer der gefährlichen: Die zweite wird nie vollständig.
 */
const documentExtensions: ReadonlySet<string> = new Set([
  // Text und Daten
  '.txt',
  '.md',
  '.markdown',
  '.rst',
  '.log',
  '.csv',
  '.tsv',
  '.json',
  '.jsonl',
  '.yaml',
  '.yml',
  '.toml',
  '.ini',
  '.xml',
  '.rtf',
  // Dokumente (ohne Makro-Varianten wie .docm)
  '.pdf',
  '.epub',
  '.docx',
  '.xlsx',
  '.pptx',
  '.odt',
  '.ods',
  '.odp',
  '.pages',
  '.numbers',
  '.key',
  // Bilder
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.svg',
  '.ico',
  '.tif',
  '.tiff',
  '.heic',
  '.avif',
  // Ton und Video
  '.mp3',
  '.wav',
  '.ogg',
  '.flac',
  '.m4a',
  '.aac',
  '.mp4',
  '.mov',
  '.webm',
  '.mkv',
  '.avi',
  // Archive (öffnen sich zum Ansehen)
  '.zip'
])

/**
 * Startet eine Datei mit gesetztem Ausführungsrecht beim Öffnen ein Programm?
 * Unter macOS ja (Terminal führt sie aus), unter Windows zählt nur die Endung.
 */
const executableBitRuns: Record<HostInfo['id'], boolean> = { win32: false, darwin: true, linux: true }

/** Was über ein Ziel des Öffnens bekannt ist. */
export interface OpenTarget {
  path: string
  folder: boolean
  executable: boolean
}

/** Kann das Öffnen dieses Eintrags ein Programm starten? Verweis und Ziel zählen beide. */
export function startsProgram(host: HostInfo['id'], ...targets: (OpenTarget | undefined)[]): boolean {
  return targets.some((target) => {
    if (!target) return false
    const extension = extensionOf(target.path)
    // Ordner öffnen im Datei-Explorer oder Finder. Ordner mit Endung (`.app`, `.workflow`) sind Programme.
    if (target.folder) return extension !== ''
    if (!documentExtensions.has(extension)) return true
    return executableBitRuns[host] && target.executable
  })
}
