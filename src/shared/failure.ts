/**
 * Ein Fehler als Ergebnis: eine Art, nach der die Oberfläche entscheidet, und
 * eine Meldung, die sie nur zeigt.
 */
export type Failure =
  /** Claude Code verlangt die interaktive Bestätigung des Startordners. */
  | { kind: 'workspace-trust'; message: string; command: string }
  /**
   * Claude Code startet mit `bypassPermissions` erst im Hintergrund, wenn der
   * Hinweis dazu einmal interaktiv bestätigt ist.
   */
  | { kind: 'bypass-disclaimer'; message: string; command: string }
  | { kind: FailureKind; message: string }

export type FailureKind =
  /** `claude` ist gescheitert oder hat etwas anderes getan als erwartet. */
  | 'cli-failed'
  /** Die Eingabe passt nicht, etwa ein leerer Name. */
  | 'invalid-input'
  /** Gerade nicht: Die Session wird geändert oder ist beschäftigt. */
  | 'busy'
  /** Die Session läuft woanders, etwa in einem Terminal oder unter neuer ID. */
  | 'elsewhere'
  /** Das Terminal der Session läuft nicht mehr. */
  | 'not-running'
  /** Die Session oder ihr Ordner ist nicht mehr da. */
  | 'gone'
  /** Das Terminal zeigt nicht, was die App erwartet. */
  | 'not-ready'
  /** Alles andere. */
  | 'unexpected'

/** Für einen Fehler ohne bekannte Art, auch eine abgelehnte Anfrage. */
export function unexpected(error: unknown): Failure {
  return { kind: 'unexpected', message: error instanceof Error ? error.message : String(error) }
}
