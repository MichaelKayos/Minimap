import { exitCodeOfPty, type PtyExit } from '../../../shared/terminal'

/**
 * Was ein Terminal nach `terminal.attach` tut. Ist es inzwischen weg (etwa nach
 * „Neu verbinden“, das ein neues baut), tut es nichts mehr: Sonst führte ein altes
 * Anhängen ins andere Fenster oder meldete die Session als gescheitert, während
 * der neue Versuch läuft (Nachlauf 02).
 */
type AttachOutcome = 'attached' | 'elsewhere' | 'failed'
type AttachFollowUp = 'fit' | 'leave' | 'fail' | 'nothing'

export function attachFollowUp(outcome: AttachOutcome, unmounted: boolean): AttachFollowUp {
  if (unmounted) return 'nothing'
  if (outcome === 'attached') return 'fit'
  if (outcome === 'elsewhere') return 'leave'
  return 'fail'
}

/**
 * Endet das gerade zugesagte `attach` gleich wieder? Ja, wenn das Terminal inzwischen abgebaut ist
 * und kein neues Terminal derselben Session im Fenster offen ist (terminal/28).
 */
export function orphanedAttach(attached: boolean, unmounted: boolean, stillOpen: boolean): boolean {
  return attached && unmounted && !stillOpen
}

/**
 * Was das Ende der Session im Terminal auslöst: nichts (sauberes Ende), den Verlust der Verbindung
 * (die Session läuft weiter, die Meldung kam schon als Ausgabe) oder ein Ende mit Fehler.
 */
export function exitFollowUp(exit: PtyExit): 'quiet' | 'connection-lost' | 'failed' {
  if (exit.kind === 'host-lost') return 'connection-lost'
  return exitCodeOfPty(exit) === 0 ? 'quiet' : 'failed'
}
