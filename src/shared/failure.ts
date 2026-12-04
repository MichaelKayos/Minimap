/**
 * Ein Fehler als Ergebnis: eine Art, nach der die Oberfläche entscheidet, und
 * eine Meldung, die sie nur zeigt.
 */
export interface Failure {
  kind: FailureKind
  message: string
}

export type FailureKind =
  /** Claude Code verlangt die interaktive Bestätigung des Startordners. */
  | 'workspace-trust'
  /**
   * Claude Code startet mit `bypassPermissions` erst im Hintergrund, wenn der
   * Hinweis dazu einmal interaktiv bestätigt ist.
   */
  | 'bypass-disclaimer'
  /** `claude --bg` im Terminal der App hat ohne neue Session aufgehört, etwa nach einem Nein. */
  | 'ended-in-terminal'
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

/**
 * Hilft ein Start im Terminal der App? Dort fragt Claude Code selbst nach der
 * Bestätigung, die über Pipes fehlt.
 */
export function confirmsInTerminal(failure: Failure): boolean {
  return failure.kind === 'workspace-trust' ||
    failure.kind === 'bypass-disclaimer' ||
    failure.kind === 'ended-in-terminal'
}

/** Ein Fehler, dessen Art feststeht. `failureOf` macht daraus ein Ergebnis. */
export class Failed extends Error {
  readonly failure: Failure

  constructor(kindOrFailure: FailureKind | Failure, message?: string) {
    const failure = typeof kindOrFailure === 'string'
      ? { kind: kindOrFailure, message: message ?? '' }
      : kindOrFailure
    super(failure.message)
    this.failure = failure
  }
}

export function failureOf(error: unknown): Failure {
  return error instanceof Failed ? error.failure : unexpected(error)
}