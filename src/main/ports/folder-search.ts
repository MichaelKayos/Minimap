/**
 * Port „FolderSearch“ (agent-inbox/17): Dateien nach Namensmuster finden und Zeilen nach regulärem Ausdruck, für die
 * Ordnerwerkzeuge eines Agenten (`local-agent/folder-tools.ts`). Dieselbe Maschine und dieselben Ausnahmen wie bei den
 * Werkzeugen Glob und Grep von Claude Code. Die Textsuche der Oberfläche bleibt der Port `TextSearch`.
 *
 * Verweisen folgt die Suche nicht; `scope` nennt den aufgelösten Eintrag, den der Aufrufer geprüft hat. `.git` und
 * `node_modules` bleiben aus, außer `scope` nennt sie.
 */
import type { Refused } from '../../shared/file-problem'
import type { TextLineMatch, TextSearchFailure } from '../../shared/text-search'

interface FolderRun {
  /** Der Ordner, absolut. */
  root: string
  /** Nur unter diesem Eintrag, relativ zu `root` mit `/`; Funde bleiben relativ zu `root`. */
  scope?: string | undefined
  /** Danach kommt kein Fund mehr. */
  signal: AbortSignal
}

interface FileRun extends FolderRun {
  /** Ein Muster wie `*.ts` oder `src/` mit Sternen und Klammern, relativ zu `root`. */
  glob: string
}

interface LineRun extends FolderRun {
  /** Ein regulärer Ausdruck in der Schreibweise von ripgrep. */
  pattern: string
  ignoreCase: boolean
  /** Nur in Dateien, die zu diesem Muster passen. */
  glob?: string | undefined
  /** Höchstens so viele Zeilen je Datei. */
  perFile: number
  lineLength: number
}

/** `invalid-pattern`: Der Ausdruck oder das Muster ist falsch geschrieben. */
export type FolderSearchEnd = { complete: boolean } | Refused<TextSearchFailure | 'invalid-pattern'>

export interface FolderSearch {
  /** Dateien, auch von `.gitignore` ausgeschlossene, nach Pfad geordnet. */
  files(run: FileRun, found: (paths: readonly string[]) => void): Promise<FolderSearchEnd>
  /** Zeilen in den Dateien, die `.gitignore` übrig lässt. */
  lines(run: LineRun, found: (matches: readonly TextLineMatch[]) => void): Promise<FolderSearchEnd>
}
