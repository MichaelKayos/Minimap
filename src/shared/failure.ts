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

/**
 * Über IPC kommt von einem Fehler nur die Meldung an. Ein Fehler mit Art reist
 * deshalb als markierte Meldung; `remoteFailure` liest sie in der Oberfläche (U3).
 * Eine Fehlerklasse ginge nicht: `contextBridge` kopiert Fehler und verwirft
 * Klasse und eigene Felder.
 */
const FAILURE_MARK = 'minimap-failure:'

export function ipcError(error: unknown): unknown {
  return error instanceof Failed ? new Error(FAILURE_MARK + JSON.stringify(error.failure)) : error
}

function readFailure(message: string): Failure | undefined {
  if (!message.startsWith(FAILURE_MARK)) return undefined
  try {
    const failure: unknown = JSON.parse(message.slice(FAILURE_MARK.length))
    if (typeof failure === 'object' && failure !== null && 'kind' in failure && 'message' in failure &&
      typeof failure.kind === 'string' && typeof failure.message === 'string') {
      return { kind: failure.kind as FailureKind, message: failure.message }
    }
  } catch {
    // Dann ist es ein gewöhnlicher Text.
  }
  return undefined
}

/**
 * Der markierte Fehler aus dem Hauptprozess, wie er in der Oberfläche ankommt.
 * Der Transport darf einen Vorsatz davorsetzen (Electron: „Error invoking remote
 * method '…': Error: “); die Markierung steht dann nach einem „: “. Ohne
 * Markierung `undefined`: ein fremder Fehler oder keiner.
 */
export function remoteFailure(error: unknown): Failure | undefined {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : undefined
  if (message === undefined) return undefined
  if (message.startsWith(FAILURE_MARK)) return readFailure(message)
  const after = message.indexOf(`: ${FAILURE_MARK}`)
  return after < 0 ? undefined : readFailure(message.slice(after + 2))
}

export function failureOf(error: unknown): Failure {
  return error instanceof Failed ? error.failure : unexpected(error)
}