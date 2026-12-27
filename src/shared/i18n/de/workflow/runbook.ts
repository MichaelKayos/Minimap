export const runbook = {
  title: 'Runbook',
  add: 'Schritt hinzufügen',
  delivery: 'Auslieferung',
  search: 'Schritte filtern …',
  all: 'Alle',
  pending: 'Unerledigt',
  empty: 'Noch keine Schritte für die Auslieferung',
  none: 'Keine passenden Schritte',
  reset: 'Filter zurücksetzen',
  type: 'Art',
  name: 'Name',
  reference: 'Referenz',
  environment: 'Umgebung',
  command: 'Befehl',
  details: 'Details',
  status: 'Status · manuell',
  edit: 'Bearbeiten',
  save: 'Speichern',
  cancel: 'Abbrechen',
  copy: 'Befehl kopieren',
  copied: 'Kopiert',
  copyFailed: 'Kopieren fehlgeschlagen',
  reload: 'Neu laden',
  loading: 'Wird gelesen …',
  types: { manual: 'Manuell', pullRequest: 'Pull Request', command: 'Befehl', deployment: 'Deployment' },
  states: { open: 'Offen', running: 'Läuft', blocked: 'Blockiert', done: 'Erledigt' },
  reason: {
    unavailable: 'Runbook nicht verfügbar',
    changed: 'Runbook wurde inzwischen geändert. Deine Änderung wurde nicht gespeichert.',
    invalid: 'Ungültiges Runbook'
  },
  step: (n: number) => 'Schritt ' + n,
  progress: (done: number, total: number) =>
    done +
    ' von ' +
    total +
    ' erledigt · ' +
    (total === done ? 'Abgeschlossen' : total - done + (total - done === 1 ? ' Schritt übrig' : ' Schritte übrig'))
}
