/**
 * Der Datei-Baum der Umgebung. Alle Pfade sind relativ zur Umgebung und mit `/`
 * getrennt. `''` ist die Umgebung selbst.
 */
export function childPath(folder: string, name: string): string {
  return folder ? `${folder}/${name}` : name
}

export interface ExplorerEntry {
  name: string
  /** Bei einem Verweis die Art seines Ziels. */
  kind: 'folder' | 'file'
  /**
   * Der Eintrag ist ein Verweis. `outside`: Sein Ziel liegt außerhalb der
   * Umgebung, dorthin folgt die App ihm nicht. `broken`: Das Ziel fehlt.
   */
  link?: 'inside' | 'outside' | 'broken'
}

/** Der Inhalt eines Ordners, Ordner vor Dateien. */
export interface ExplorerListing {
  folder: string
  /** `undefined`: Der Ordner ließ sich nicht lesen. */
  entries?: ExplorerEntry[]
}

/** Von größeren Dateien liest die Vorschau nur den Anfang. */
export const PREVIEW_TEXT_BYTES = 1024 * 1024
/** Ein Bild lässt sich nicht anreißen. Bis zu dieser Größe zeigt die App es ganz. */
export const PREVIEW_IMAGE_BYTES = 20 * 1024 * 1024

/** Was die Vorschau von einer Datei zeigt. */
export type FilePreview =
  /**
   * `truncated`: Das ist nur der Anfang, und der Text lässt sich nicht
   * bearbeiten. `hash` kennzeichnet die gelesenen Bytes: Beim Speichern prüft
   * die App damit, ob sich die Datei seitdem geändert hat.
   */
  | { kind: 'text'; text: string; truncated: boolean; hash: string }
  | { kind: 'image'; mimeType: string; data: Uint8Array }
  /** „Keine Vorschau“; das Standardprogramm kann die Datei trotzdem öffnen. */
  | { kind: 'none'; tooLarge?: boolean }
  /**
   * Es gibt nichts zu lesen und nichts zu öffnen. `outside`: ein Verweis auf ein
   * Ziel außerhalb der Umgebung.
   */
  | { kind: 'unavailable'; reason: 'missing' | 'outside' | 'unreadable' }

/** Die Hälften des Hauptbereichs: Jede hat ihre eigene Vorschau. */
export type PreviewSlot = 'primary' | 'secondary'

/** Der Stand der offenen Vorschau. */
export interface PreviewUpdate {
  /** In welcher Hälfte die Vorschau steht. */
  slot: PreviewSlot
  path: string
  preview: FilePreview
}

/** Das Ergebnis von „Speichern“. */
export type FileSaveResult =
  /** `hash` kennzeichnet die geschriebenen Bytes wie `FilePreview`. */
  | { ok: true; hash: string }
  /**
   * `changed`: Die Datei ist nicht mehr so, wie der Editor sie geladen hat.
   * Geschrieben wurde nichts. `failed`: Es ließ sich nicht schreiben.
   */
  | { ok: false; reason: 'changed' | 'failed'; message: string }

/**
 * Mehr Dateien durchsucht die Suche nicht, etwa wenn die Umgebung der
 * Benutzerordner ist.
 */
export const MAX_SEARCH_FILES = 1_000_000

/** Ein Stück der Dateiliste für die Suche nach Dateinamen. */
export interface FileListChunk {
  /** Pfade relativ zur Umgebung. */
  files: string[]
  /** Das letzte Stück: Die Liste ist vollständig, bis auf `truncated`. */
  done: boolean
  /** Es waren mehr als `MAX_SEARCH_FILES`. Die tiefsten fehlen. */
  truncated: boolean
  /** So viele Ordner ließen sich bisher nicht lesen. Ihre Dateien fehlen. */
  unreadable: number
}

/** `searchId` ordnet das Stück seiner Suche zu. */
export interface FileSearchChunk extends FileListChunk {
  searchId: number
}
