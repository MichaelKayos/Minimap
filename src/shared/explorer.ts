/**
 * Der Datei-Baum der Umgebung. Alle Pfade sind relativ zur Umgebung und mit `/`
 * getrennt. `''` ist die Umgebung selbst.
 */
import type { PaneId } from './pane'

export function childPath(folder: string, name: string): string {
  return folder ? `${folder}/${name}` : name
}

/** Der Name eines Eintrags ohne Ordner, der letzte Teil nach `/`. */
export function entryName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

/**
 * Die Endung eines Pfads, klein, mit Punkt (`.md`); ohne Endung `''`. Wie
 * `path.extname`, aber ohne Node und für `/` wie `\\` als Trenner: Ein Name
 * wie `.bashrc` hat keine, `a.` die Endung `.`.
 */
export function extensionOf(path: string): string {
  const name = path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1)
  const dot = name.lastIndexOf('.')
  return dot <= 0 ? '' : name.slice(dot).toLowerCase()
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

/** Der Inhalt eines Ordners, in der Reihenfolge des Dateisystems; sortiert die Oberfläche (`sortEntries`). */
export interface ExplorerListing {
  folder: string
  /** Zählt je Fenster hoch, wenn ein Stand eines Ordners hinausgeht; ein größerer Wert ist neuer (architecture/82). */
  revision: number
  /** `undefined`: Der Ordner ließ sich nicht lesen. */
  entries?: ExplorerEntry[]
}

/**
 * Ob zwei Stände desselben Ordners gleich sind, unabhängig von der Reihenfolge der
 * Einträge (das Dateisystem liest sie mal so, mal so) und ohne `revision`. Die
 * Einträge ordnet sie nach Name (Code-Einheiten), ohne `Intl` und ohne Sprache; Namen sind im Ordner einmalig.
 */
export function sameListing(a: Omit<ExplorerListing, 'revision'>, b: Omit<ExplorerListing, 'revision'>): boolean {
  if (a.folder !== b.folder) return false
  if (!a.entries || !b.entries) return a.entries === b.entries
  if (a.entries.length !== b.entries.length) return false
  const byName = (x: ExplorerEntry, y: ExplorerEntry): number => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0)
  const left = a.entries.toSorted(byName)
  const right = b.entries.toSorted(byName)
  return left.every((entry, i) => {
    const other = right[i]!
    return entry.name === other.name && entry.kind === other.kind && entry.link === other.link
  })
}

/** Schreibgrenze für alle Texte, zugleich Lesegrenze für gewöhnliche Textdateien. */
export const PREVIEW_TEXT_BYTES = 1024 * 1024
export const MARKDOWN_RENDER_BYTES = 5 * PREVIEW_TEXT_BYTES
export const MARKDOWN_READ_BYTES = 20 * PREVIEW_TEXT_BYTES
export const isMarkdownName = (fileName: string): boolean => /\.(md|markdown)$/i.test(fileName)

/**
 * Die Endungen, die die Vorschau selbst darstellt (`isMarkdownName`, `isHtmlFile`): Eine Nutzer-Erweiterung darf
 * sie nicht als Inhaltsart belegen (erweiterungen/24), sonst wäre Markdown nicht mehr im Texteditor schreibbar.
 */
export const BUILT_IN_VIEW_FILES = ['.md', '.markdown', '.html', '.htm'] as const

/** Ein Bild lässt sich nicht anreißen. Bis zu dieser Größe zeigt die App es ganz. */
export const PREVIEW_IMAGE_BYTES = 20 * 1024 * 1024
/** Bis zu dieser Größe zeigt die Vorschau eine HTML-Datei gerendert (Spec `html-vorschau` 4.1). */
export const PREVIEW_HTML_BYTES = 20 * 1024 * 1024

/**
 * Ob die Vorschau die Datei gerendert zeigen kann: `.html` oder `.htm`, Groß/Klein egal.
 * Hier und nicht in `preview-frame.ts`: Die Oberfläche braucht beim Start nur das.
 */
export function isHtmlFile(name: string): boolean {
  return /\.html?$/i.test(name)
}

/** Was die Vorschau von einer Datei zeigt. */
export type FilePreview =
  /**
   * `truncated`: Das ist nur der Anfang, und der Text lässt sich nicht
   * bearbeiten. `hash` kennzeichnet die gelesenen Bytes: Beim Speichern prüft
   * die App damit, ob sich die Datei seitdem geändert hat.
   * `markdownMode`: oberhalb der Schreibgrenze nur lesen, auch ohne Kürzung.
   * Nur bei `.html`/`.htm`: `frameUrl` ist die Adresse der gerenderten Ansicht,
   * `tooLargeToRender` heißt, die Datei ist größer als `PREVIEW_HTML_BYTES`.
   */
  | {
      kind: 'text'
      text: string
      truncated: boolean
      hash: string
      readOnly?: boolean
      markdownMode?: 'deferred' | 'large'
      frameUrl?: string
      tooLargeToRender?: boolean
    }
  /** Eine Adresse im Fenster-Bereich. Sie gilt nur bis zur nächsten Änderung. */
  | { kind: 'image'; url: string }
  /** „Keine Vorschau“; das Standardprogramm kann die Datei trotzdem öffnen. */
  | { kind: 'none'; tooLarge?: boolean }
  /**
   * Es gibt nichts zu lesen und nichts zu öffnen. `outside`: ein Verweis auf ein
   * Ziel außerhalb der Umgebung.
   */
  | { kind: 'unavailable'; reason: 'missing' | 'outside' | 'unreadable'; movedTo?: string }

/** Der Stand der offenen Vorschau. */
export interface PreviewUpdate {
  /** In welchem Feld die Vorschau steht: seine ID (`shared/pane.ts`). */
  slot: PaneId
  path: string
  preview: FilePreview
}

/** Ein Link aus der HTML-Vorschau in `slot` mit `path`, noch nicht geöffnet (html-vorschau 4.3). */
export interface PreviewLinkRequest {
  slot: PaneId
  path: string
  address: string
}

/** Das Ergebnis von „Speichern“. */
export type FileSaveResult =
  /** `hash` kennzeichnet die geschriebenen Bytes wie `FilePreview`. */
  | { ok: true; hash: string; historyFailed?: true }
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

/**
 * Ordner vor Dateien, je nach Namen, Zahlen als Zahlen. Sortiert in der Sprache
 * der Oberfläche (`localeOf`); der Hauptprozess liefert unsortiert und
 * braucht dafür kein `Intl` (ein anderes Backend kann die Sortierung nicht nachbilden).
 */
export function sortEntries(entries: readonly ExplorerEntry[], locale: string): ExplorerEntry[] {
  const byName = new Intl.Collator(locale, { numeric: true }).compare
  return [...entries].sort(
    (a, b) => Number(b.kind === 'folder') - Number(a.kind === 'folder') || byName(a.name, b.name)
  )
}

/** Die Bildarten, die die Vorschau zeigt, nach Endung. */
const imageTypes: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp'
}

/** Ein PDF kann als reiner Text beginnen und ist trotzdem keiner. */
const neverText: ReadonlySet<string> = new Set(['.pdf'])

/** Wie die Vorschau eine Datei liest, nach ihrer Endung: als Bild, gar nicht als Text oder als Text. */
type PreviewClass = { kind: 'image'; mimeType: string } | { kind: 'no-text' } | { kind: 'text' }

export function previewClassOf(entry: string): PreviewClass {
  const extension = extensionOf(entry)
  const mimeType = Object.hasOwn(imageTypes, extension) ? imageTypes[extension] : undefined
  if (mimeType) return { kind: 'image', mimeType }
  return neverText.has(extension) ? { kind: 'no-text' } : { kind: 'text' }
}
