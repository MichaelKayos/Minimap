/** Native Verdichtung (M15, Ticket 71; D41, ADR 0031): Auftrag, Sperre und Protokoll. */
export const nativeCompaction = {
  action: 'Verdichten',
  log: 'Verdichtungen',
  unsupported: 'Native Verdichtung nicht verfügbar',
  blocked: (reason: string) => `Verdichtung gesperrt · ${reason}`,
  blocks: {
    observer: 'Beobachterzugriff',
    ended: 'Session beendet',
    decision: 'Offene Entscheidung',
    running: 'Arbeit läuft',
    pending: 'Verdichtung angefordert',
    unclear: 'Ergebnis unklar'
  },
  triggers: { provider: 'Anbieter', requested: 'Auftrag' },
  states: {
    requested: 'Angefordert',
    completed: 'Abgeschlossen',
    interrupted: 'Abgebrochen',
    failed: 'Fehlgeschlagen',
    uncertain: 'Ausgang unklar',
    refused: 'Abgelehnt'
  },
  unknown: 'Unbekannt',
  estimated: 'Geschätzt',
  noRetry: 'Keine automatische Wiederholung',
  again: 'Erneut anfordern',
  markDone: 'Als erledigt markieren',
  failed: 'Verdichtung nicht angefordert',
  /** Die Zeile im Verlauf; der lokale Verlauf davor bleibt lesbar. */
  notices: { completed: 'Verdichtet', interrupted: 'Verdichtung abgebrochen', failed: 'Verdichtung fehlgeschlagen' }
}
