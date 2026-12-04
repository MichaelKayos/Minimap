/**
 * Was ein Terminal nach `terminal.attach` tut. Ist es inzwischen weg (etwa nach
 * „Neu verbinden“, das ein neues baut), tut es nichts mehr: Sonst führte ein altes
 * Anhängen ins andere Fenster oder meldete die Session als gescheitert, während
 * der neue Versuch läuft (Nachlauf 02).
 */
export type AttachOutcome = 'attached' | 'elsewhere' | 'failed'
export type AttachFollowUp = 'fit' | 'leave' | 'fail' | 'nothing'

export function attachFollowUp(outcome: AttachOutcome, unmounted: boolean): AttachFollowUp {
  if (unmounted) return 'nothing'
  if (outcome === 'attached') return 'fit'
  if (outcome === 'elsewhere') return 'leave'
  return 'fail'
}
