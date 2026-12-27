import type { Messages } from '../../../shared/i18n'
import { isPlaceholderLine } from '../../../shared/screen-settle'
import { exitCodeOfPty, type PtyExit } from '../../../shared/terminal'
import { terminalNotice } from '../../../shared/terminal-notice'
import { m } from '../composables/use-i18n'

/** Wie weit `claude attach` ist: bis zur ersten Ausgabe `starting`; `ended` heißt zu Ende oder nie entstanden. */
export type AttachState = 'starting' | 'running' | 'ended'

/**
 * Was ein Terminal nach `terminal.attach` tut. Ist es inzwischen weg (etwa nach
 * „Neu verbinden“, das ein neues baut), räumt es nur seine zugesagte Verbindung
 * auf. Ein alter Versuch darf weder das Fenster wechseln noch einen Fehler melden.
 */
type AttachOutcome = 'attached' | 'elsewhere' | 'failed'
type AttachFollowUp = 'fit' | 'leave' | 'fail' | 'detach' | 'nothing'

export function attachFollowUp(outcome: AttachOutcome, unmounted: boolean): AttachFollowUp {
  if (unmounted) return outcome === 'attached' ? 'detach' : 'nothing'
  if (outcome === 'attached') return 'fit'
  if (outcome === 'elsewhere') return 'leave'
  return 'fail'
}

/**
 * Was das Ende der Session im Terminal auslöst: nichts (sauberes Ende), den Verlust der Verbindung
 * (die Session läuft weiter, die Meldung kam schon als Ausgabe), ein Ende mit Fehler oder, wenn
 * der abgestürzte Helfer auf „Neu verbinden“ wartet (`restart-blocked`), nur diesen Schritt am
 * Aufbau, ohne Hinweis im Terminal.
 */
export function exitFollowUp(exit: PtyExit): 'quiet' | 'connection-lost' | 'restart-blocked' | 'failed' {
  if (exit.kind === 'host-lost') return exit.restartBlocked ? 'restart-blocked' : 'connection-lost'
  return exitCodeOfPty(exit) === 0 ? 'quiet' : 'failed'
}

/** Ein Stück Ausgabe: Nach dem Ende zählt keines mehr; das erste beendet den Aufbau. */
export function outputStep(state: AttachState): 'ignore' | 'first' | 'draw' {
  if (state === 'ended') return 'ignore'
  return state === 'starting' ? 'first' : 'draw'
}

/**
 * Was das Terminal zum Ende der Session schreibt und zeigt (`exitFollowUp`): `notice` ist der Hinweis
 * im Terminal, wenn es nicht wie gewohnt endete, in der Sprache der App; `message` die Meldung zum
 * Verlust der Verbindung oder zum Ende mit Fehler. Wartet der Helfer auf „Neu verbinden“, nichts davon.
 */
export type ExitReport =
  | { step: 'restart-blocked' }
  | { step: 'quiet'; notice: string | undefined }
  | { step: 'connection-lost' | 'failed'; notice: string | undefined; message: string }

export function exitReport(exit: PtyExit, texts: Messages = m()): ExitReport {
  const step = exitFollowUp(exit)
  if (step === 'restart-blocked') return { step }
  const notice = terminalNotice(exit, texts.failures.terminal)
  if (step === 'quiet') return { step, notice }
  const terminal = texts.environment.terminal
  const message = step === 'connection-lost' ? terminal.connectionLost : terminal.attachEnded(exitCodeOfPty(exit))
  return { step, notice, message }
}

/** Eine Meldung ganz unten in einer neuen Zeile: Die Kachel zeigt nur die unteren Zeilen. */
export function atBottom(message: string): string {
  return `\x1b[0m\x1b[999;1H\r\n${message}`
}

/** Der Grund am Schritt, wenn es vor dem ersten Bild endet: die Zeilen des Bildschirms ohne Platzhalter, dann die Meldung (T8). */
export function failureWithScreen(lines: readonly string[], message: string): string {
  return [...lines.filter((line) => !isPlaceholderLine(line)), message].join('\n')
}
