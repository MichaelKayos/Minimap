import { agentMessages } from './agent-messages'

export const inboxJobs = {
  exportMetrics: 'Messpunkt exportieren',
  exportHint:
    'Alle Zustellungen dieser Umgebung als Kennzahlen für den Inspector speichern. Die Filter gelten nur für die Tabelle.',
  noJournal: 'Zustellungsjournal nicht verfügbar',
  search: 'Aufträge durchsuchen',
  continuation: 'Fortsetzung',
  conditions: { all: 'Alle Ergebnisse', first: 'Erstes Ergebnis', none: 'Keine Fortsetzung' },
  result: 'Ergebnis',
  waiting: 'Wartet auf Ergebnisse',
  title: 'Auftrag',
  origin: 'Zum Ursprung',
  next: 'Zur Neuzuweisung',
  target: 'Zuweisen an',
  note: 'Grund oder Ergebnis',
  apply: 'Übernehmen',
  close: 'Schließen',
  retry: 'Veröffentlichung wiederholen',
  resolve: 'Als gescheitert abschließen',
  confirmEnd: 'Die Ausführung ist nachweislich beendet',
  confirm: 'Neu zuweisen und bisherigen Empfänger benachrichtigen',
  again: 'Erneut beauftragen',
  missing: 'Keine weiteren Empfänger',
  pending: 'Veröffentlichung ausstehend',
  action: {
    complete: 'Erledigen',
    decline: 'Ablehnen',
    block: 'Blockieren',
    ask: 'Rückfrage',
    reassign: 'Neu zuweisen'
  },
  outcome: agentMessages.jobOutcome,
  state: {
    queued: 'Wartet',
    claimed: 'Übernommen',
    running: 'In Arbeit',
    completed: 'Erledigt',
    failed: 'Gescheitert',
    uncertain: 'Unklar',
    declined: 'Abgelehnt',
    blocked: 'Blockiert',
    question: 'Rückfrage',
    reassigned: 'Weitergegeben'
  },
  error: {
    busy: 'Bereits übernommen',
    conflict: 'Auftrag wurde geändert',
    unavailable: 'Auftrag nicht verfügbar',
    unauthorized: 'Keine Freigabe',
    missing: 'Auftrag nicht gefunden',
    uncertain: 'Ausgang unklar',
    invalid_input: 'Ungültige Eingabe'
  }
}
