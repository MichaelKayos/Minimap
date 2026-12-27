import * as v from 'valibot'

/**
 * Ein Fehler als Ergebnis: eine Art, nach der die Oberfläche entscheidet, und
 * eine Meldung, die sie nur zeigt.
 */
export interface Failure {
  kind: FailureKind
  message: string
}

/** Jede Art eines Fehlers, einmal; `FailureKind` und `failureSchema` (auch im Vertrag, `contract/values.ts`) kommen daraus. */
const FAILURE_KINDS = [
  /** Claude Code verlangt die interaktive Bestätigung des Startordners. */
  'workspace-trust',
  /**
   * Claude Code startet mit `bypassPermissions` erst im Hintergrund, wenn der
   * Hinweis dazu einmal interaktiv bestätigt ist.
   */
  'bypass-disclaimer',
  /** `claude --bg` im Terminal der App hat ohne neue Session aufgehört, etwa nach einem Nein. */
  'ended-in-terminal',
  /** Die Plattform hat sicher keinen Prozess gestartet. Anders als bei Verbindungsverlust darf die Belegung enden. */
  'not-started',
  /** `claude` ist gescheitert oder hat etwas anderes getan als erwartet. */
  'cli-failed',
  /** Erfolgreicher CLI-Aufruf ohne verwertbare Startbestätigung. */
  'unclear-start',
  /** Die Eingabe passt nicht, etwa ein leerer Name. */
  'invalid-input',
  /** Der Prompt ist über der Grenze des Agenten-Turns; er wird nicht gekürzt (cli-aufrufe, Entscheidung P6). */
  'too-large',
  /** Ein Agenten-Turn fand das Programm seines Anbieters nicht (cli-aufrufe/53); es lief kein Prozess. */
  'not-installed',
  /**
   * Gründe des Startdiensts (cli-aufrufe/08): Ein Zusatzargument oder eine Abweichung trifft ein festes Flag, die CLI
   * nennt ein Flag nicht in `--help`, ein Wert passt nicht, das gewählte Programm passt nicht oder den Weg gibt es hier
   * nicht. Der Lauf hält an und nennt den Grund als Wort.
   */
  'flag-locked',
  'flag-unknown',
  'value-invalid',
  'program-incompatible',
  'path-unsupported',
  /** Das Konto des Starts ist nicht mehr oder schon früher eingetragen (mehrere-konten/04): Es lief nichts. */
  'account-missing',
  'account-duplicate',
  'account-unreachable',
  /** Der Nutzer hat das Konto in diesem Projekt ausgeschaltet (mehrere-konten/18). */
  'account-off',
  /** Ein Worktree, dessen Projekt sich nicht feststellen lässt (mehrere-konten/21). */
  'project-unknown',
  /** Eine wartende Session des Autopiloten lässt sich nicht fortsetzen (`SESSION_REFUSALS`, agent-inbox/62). */
  'session-options-unreadable',
  'session-bypass',
  'session-empty',
  'session-unreachable',
  /** Ein Start ohne Nutzer in einem abgemeldeten Konto (D14). */
  'signed-out',
  /** Der Turn endete am Limit des Kontos (mehrere-konten/10). */
  'rate-limited',
  /**
   * Diese Art von Verbindung darf den Eintrag nicht rufen (architecture/113,
   * ADR 0024): Er nennt sie nicht in `clients`. Der Router weist ab, kein Handler läuft.
   */
  'refused',
  /** Gerade nicht: Die Session wird geändert oder ist beschäftigt. */
  'busy',
  /** Die Session läuft woanders, etwa in einem Terminal oder unter neuer ID. */
  'elsewhere',
  /** Das Terminal der Session läuft nicht mehr. */
  'not-running',
  /** Die Session oder ihr Ordner ist nicht mehr da. */
  'gone',
  /** Das Terminal zeigt nicht, was die App erwartet. */
  'not-ready',
  /**
   * Die Vorbereitung eines neuen Worktrees scheiterte (worktree-management/06):
   * Der Worktree steht; „Trotzdem starten“ startet darin ohne Vorbereitung.
   */
  'preparation-failed',
  /**
   * Die Vorbereitung wartet auf Zustimmung zu ihren Befehlen (Spec Q34): Der
   * Worktree steht, die Meldung nennt die Befehle; „Ausführen“ oder „Ohne
   * Vorbereitung starten“.
   */
  'setup-approval',
  /**
   * `worktree add` scheiterte, Git führt den Ordner aber als Worktree
   * (worktree-management/17): „Entfernen“ oder „Erneut anlegen“, kein zweiter.
   */
  'worktree-incomplete',
  /**
   * Der Nutzer brach „Worktree anlegen“ ab (worktree-management/19): Minimap
   * hat den halben Worktree samt Branch entfernt; keine Session.
   */
  'worktree-cancelled',
  /** Die persönliche Arbeitskopie, das Ziel des Starts, gibt es nicht oder sie ist belegt; die Meldung nennt den Grund. */
  'checkout-unavailable',
  /**
   * Der Nutzer brach Kopieren oder Vorbereiten ab (worktree-management/19):
   * Der Worktree bleibt, nicht vorbereitet; „Ohne Vorbereitung starten“ oder „Abbrechen“.
   */
  'preparation-cancelled',
  /** Alles andere. */
  'unexpected'
] as const

export type FailureKind = (typeof FAILURE_KINDS)[number]

/** Für einen Fehler ohne bekannte Art, auch eine abgelehnte Anfrage. */
export function unexpected(error: unknown): Failure {
  return { kind: 'unexpected', message: error instanceof Error ? error.message : String(error) }
}

/**
 * Hilft ein Start im Terminal der App? Dort fragt Claude Code selbst nach der
 * Bestätigung, die über Pipes fehlt.
 */
export function confirmsInTerminal(failure: Failure): boolean {
  return (
    failure.kind === 'workspace-trust' || failure.kind === 'bypass-disclaimer' || failure.kind === 'ended-in-terminal'
  )
}

/**
 * Lässt sich trotzdem starten? Nur nach einer gescheiterten oder
 * abgebrochenen Vorbereitung (worktree-management/19) oder vor nicht
 * zugelassenen Befehlen (Q34); der Worktree steht.
 */
export function startsAnyway(failure: Failure): boolean {
  return (
    failure.kind === 'preparation-failed' ||
    failure.kind === 'setup-approval' ||
    failure.kind === 'preparation-cancelled'
  )
}

/** Ein Fehler, dessen Art feststeht. `failureOf` macht daraus ein Ergebnis. */
export class Failed extends Error {
  readonly failure: Failure

  constructor(kindOrFailure: FailureKind | Failure, message?: string) {
    const failure = typeof kindOrFailure === 'string' ? { kind: kindOrFailure, message: message ?? '' } : kindOrFailure
    super(failure.message)
    this.failure = failure
  }
}

/**
 * Über IPC kommt von einem Fehler nur die Meldung an. Jeder Fehler einer
 * Anfrage reist deshalb als markierte Meldung, einer ohne Art als `unexpected`;
 * `remoteFailure` liest sie in der Oberfläche (U3). Eine Fehlerklasse ginge
 * nicht: `contextBridge` kopiert Fehler und verwirft Klasse und eigene Felder.
 */
const FAILURE_MARK = 'minimap-failure:'

/**
 * Ein Fehler als Daten, nur mit einer bekannten Art: für die markierte Meldung
 * aus dem Hauptprozess und als Schema `failure` des Vertrags (`contract/values.ts`).
 */
export const failureSchema = v.object({ kind: v.picklist(FAILURE_KINDS), message: v.string() })

/** Der Fehler, mit dem eine Anfrage über IPC ablehnt: immer markiert, ohne Art als `unexpected`. */
export function ipcError(error: unknown): Error {
  return new Error(FAILURE_MARK + JSON.stringify(failureOf(error)))
}

/**
 * Der markierte Fehler aus dem Hauptprozess, wie ihn ein `Transport` liefert:
 * die Markierung am Anfang der Meldung, ohne Vorsatz (Zusage am Typ
 * `Transport` in `contract/client.ts`). Ohne Markierung oder mit unbekannter
 * Art `undefined`: ein fremder Fehler oder keiner.
 */
export function remoteFailure(error: unknown): Failure | undefined {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : undefined
  if (message === undefined || !message.startsWith(FAILURE_MARK)) return undefined
  try {
    const parsed = v.safeParse(failureSchema, JSON.parse(message.slice(FAILURE_MARK.length)))
    if (parsed.success) return { kind: parsed.output.kind, message: parsed.output.message }
  } catch {
    // Dann ist es ein gewöhnlicher Text.
  }
  return undefined
}

export function failureOf(error: unknown): Failure {
  return error instanceof Failed ? error.failure : unexpected(error)
}

/**
 * Der Fehler als Ergebnis, mit seiner Art (reliability/09): eine markierte
 * Ablehnung aus dem Hauptprozess (`remoteFailure`) oder ein `Failed` behält
 * sie, alles andere ist `unexpected`. Ist eine Ablehnung ohne Art,
 * ersetzt `unexpectedText` ihren rohen Text, etwa durch einen allgemeinen
 * Satz: Den rohen Text hat der Router protokolliert.
 */
export function failureFrom(error: unknown, unexpectedText?: string): Failure {
  const remote = remoteFailure(error)
  if (!remote) return failureOf(error)
  return remote.kind === 'unexpected' && unexpectedText !== undefined
    ? { kind: 'unexpected', message: unexpectedText }
    : remote
}
