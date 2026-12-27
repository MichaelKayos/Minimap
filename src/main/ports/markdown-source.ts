/**
 * Port „Fremder Markdown-Ordner“: die Quelle eines Imports von Anforderungen
 * lesen (Spec `.scratch/workflow-board/specs/anforderungen-importieren.md`,
 * Entscheidung 9). Der Ordner darf außerhalb jeder Umgebung liegen; er kommt
 * nur aus dem Ordnerdialog des Systems, nie aus der Oberfläche. Der Port liest
 * nur: rekursiv die Dateien `*.md`, ohne `.obsidian/`, `.trash/`, `.git/` und
 * `node_modules/` in jeder Tiefe (`SKIPPED_SOURCE_FOLDERS`), ohne Verweisen zu
 * folgen, mit Grenzen für Zahl und Größe. Schreiben kann er nicht.
 * Umgesetzt in `adapters/node-files/markdown-source.ts`, Ersatz in
 * `tests/fakes/markdown-source.ts`, beide gegen `tests/markdown-source/conformance.ts`.
 */
import type { Refused } from '../../shared/file-problem'

export interface MarkdownSourceLimits {
  /** Höchstens so viele Markdown-Dateien, sonst `too-many`. */
  maxFiles: number
  /** Eine größere Datei steht in `skipped` (`too-large`). */
  maxFileBytes: number
  /** Alle gelesenen Dateien zusammen höchstens so groß, sonst `too-large`. */
  maxTotalBytes: number
}

/**
 * Warum eine einzelne Datei nicht gelesen wurde: größer als `maxFileBytes`
 * (`too-large`), kein UTF-8 oder mit Nullbyte (`not-text`), ein Verweis
 * (Symlink, Junction) namens `*.md`, dem der Port nicht folgt (`link`), sonst
 * `failed` (auch ein Unterordner, der sich nicht lesen ließ).
 */
type MarkdownSkipReason = 'too-large' | 'not-text' | 'link' | 'failed'

/** Eine Datei oder ein Unterordner, relativ zur Quelle mit `/`, in NFC. */
export interface MarkdownSourceFile {
  path: string
  text: string
}

/** Die gelesenen Dateien nach Pfad; was nicht ging, mit Grund daneben: Nichts fällt still weg. */
export interface MarkdownSourceRead {
  files: MarkdownSourceFile[]
  skipped: { path: string; reason: MarkdownSkipReason }[]
}

/**
 * Warum der Ordner nicht ging: `missing` (gibt es nicht), `not-a-folder`,
 * `too-many` (mehr als `maxFiles`), `too-large` (zusammen mehr als
 * `maxTotalBytes`), sonst `failed`.
 */
export type MarkdownSourceReason = 'missing' | 'not-a-folder' | 'too-many' | 'too-large' | 'failed'

export interface MarkdownSource {
  /** `folder`: der volle Pfad, wie der Ordnerdialog des Systems ihn liefert. */
  readMarkdown(
    folder: string,
    limits: MarkdownSourceLimits
  ): Promise<MarkdownSourceRead | Refused<MarkdownSourceReason>>
  /**
   * Ein Ordner nach dem Auflösen aller Verweise (Symlinks, Junctions), in der
   * Schreibweise des Systems: Gibt es ihn noch nicht, der tiefste vorhandene
   * Ordner darüber aufgelöst und der Rest angehängt. `undefined`, wenn sich
   * nichts davon auflösen lässt. Damit prüft der Import, ob Quelle und
   * Basisordner sich überschneiden (`importOverlap`).
   */
  realFolder(path: string): Promise<string | undefined>
}
