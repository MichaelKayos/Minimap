import { callRefusals } from './call-refusals'

export const workflowAssistant = {
  title: 'Workflow-Assistent',
  instructions: 'Anweisungen',
  allow: 'Einmal erlauben',
  cancel: 'Abbrechen',
  approve: 'Schreibgeschützte KI-Session starten?',
  disclosure:
    'Der Anbieter erhält deine Anweisung und die Diagrammstruktur. Er darf Projektdateien lesen. Es können Kosten entstehen.',
  action: 'Aktion',
  draft: 'Entwurf erstellen',
  edit: 'Änderungen vorschlagen',
  analysis: 'KI-Analyse',
  model: 'Gesamtes Modell',
  selection: 'Auswahl',
  submit: 'KI anfragen',
  waiting: 'Antwort wird erstellt …',
  local: 'Lokale Prüfung',
  ok: 'Keine zusätzlichen Hinweise.',
  issues: {
    rights: 'Vollzugriff prüfen.',
    cycle: 'Schleife auf Abbruchbedingung prüfen.',
    effort: 'Hoher Aufwand oder Wiederholungen können Kosten erhöhen.',
    recovery: 'Fehlerpfad oder Kompensation fehlt.'
  },
  errors: {
    unavailable: 'Kein Anbieter verfügbar.',
    denied: 'Keine Freigabe für diese Anfrage.',
    auth: 'Anmeldung beim Anbieter erforderlich.',
    sensitive: 'Vertrauliche Angaben erkannt.',
    invalid: 'Eingabe oder Antwort ist ungültig.',
    ...callRefusals,
    failed: 'KI-Anfrage fehlgeschlagen.',
    cancelled: 'KI-Anfrage abgebrochen.'
  },
  changes: 'Vorgeschlagene Änderungen',
  unknown: 'Unbekannte Zuordnung',
  apply: 'Übernehmen',
  discard: 'Verwerfen',
  preview: 'Vorschau',
  before: 'Vorher',
  after: 'Nachher',
  done: 'Alle Vorschläge bearbeitet.',
  invalid: 'Dieser Vorschlag passt nicht mehr zum Modell.',
  open: 'Element anzeigen',
  actions: {
    task: 'Aufgabe einfügen',
    rename: 'Umbenennen',
    instruction: 'Anweisung ändern',
    condition: 'Bedingung ändern'
  }
}
