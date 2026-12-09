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
 * Was das Ende der Session im Terminal auslöst: nichts (sauberes Ende), den Verlust der Verbindung
 * (die Session läuft weiter, die Meldung kam schon als Ausgabe) oder ein Ende mit Fehler.
 */
export function exitFollowUp(exitCode: number, connectionLostCode: number): 'quiet' | 'connection-lost' | 'failed' {
  if (exitCode === 0) return 'quiet'
  return exitCode === connectionLostCode ? 'connection-lost' : 'failed'
}
