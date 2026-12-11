import { exitCodeOfPty, type PtyExit } from '../../../shared/terminal'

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
 * (die Session läuft weiter, die Meldung kam schon als Ausgabe) oder ein Ende mit Fehler.
 */
export function exitFollowUp(exit: PtyExit): 'quiet' | 'connection-lost' | 'failed' {
  if (exit.kind === 'host-lost') return 'connection-lost'
  return exitCodeOfPty(exit) === 0 ? 'quiet' : 'failed'
}
