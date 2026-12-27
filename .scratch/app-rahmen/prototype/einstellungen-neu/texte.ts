/**
 * Neue Texte des Clickdummys app-rahmen/83, Deutsch und Englisch. Beim Bau ziehen sie in den Katalog
 * (`src/shared/i18n/<sprache>/settings-page.ts`); bis dahin wählt `words()` nach der Sprache der App.
 * Was der Katalog schon hat, kommt aus dem Katalog.
 */
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'

const de = {
  groups: {
    general: 'Allgemein',
    documents: 'Dokumente',
    providers: 'Anbieter',
    inbox: 'Inbox',
    autopilot: 'Autopilot',
    workflow: 'Workflow',
    extensions: 'Erweiterungen'
  },
  sections: {
    general: 'Allgemein',
    documents: 'Dokumente',
    providers: 'Vorgaben',
    connections: 'Verbindungen und Diagnose',
    'inbox-messages': 'Nachrichten',
    'inbox-limits': 'Ausführung',
    'inbox-rights': 'Kommunikation',
    'inbox-mcp': 'Verbindungen und Diagnose',
    autopilot: 'Autopilot',
    workflow: 'Board',
    'workflow-templates': 'Vorlagen',
    extensions: 'Erweiterungen'
  },
  /** Die Geltung als Wort an der Zeile (Entscheidung 2). */
  folderScope: 'Dieser Ordner',
  filter: 'Einstellungen filtern',
  noHits: 'Keine Einstellung',
  section: 'Abschnitt',
  closeButton: 'Fenster schließen',
  closeButtons: { tray: 'In den Tray', quit: 'App beenden' },
  trayMissing: 'Kein Tray',
  ribbon: 'Ribbon',
  moveUp: (name: string) => `${name} nach oben`,
  moveDown: (name: string) => `${name} nach unten`,
  resetReader: 'Lesedarstellung zurücksetzen',
  density: 'Dichte',
  workflowBase: 'Basisordner',
  workflowColumns: 'Spalten',
  edit: 'Bearbeiten',
  noLimit: 'Ohne Grenze',
  range: (min: number, max: number) => `${min} bis ${max}`,
  pending: 'Wartet',
  disableQuestion: (name: string) => `${name} abschalten? Laufende Sessions bleiben offen.`,
  hiddenArea: 'Ausgeblendet',
  rules: 'Regeln',
  resetDone: 'Zurückgesetzt',
  undo: 'Rückgängig',
  allFolders: 'Alle Ordner',
  background: 'Weiter ausführen, wenn der Ordner geschlossen ist',
  backgroundTitle: 'Hintergrundbetrieb',
  backgroundMissing: 'Nicht verfügbar'
}

const en: typeof de = {
  groups: {
    general: 'General',
    documents: 'Documents',
    providers: 'Providers',
    inbox: 'Inbox',
    autopilot: 'Autopilot',
    workflow: 'Workflow',
    extensions: 'Extensions'
  },
  sections: {
    general: 'General',
    documents: 'Documents',
    providers: 'Defaults',
    connections: 'Connections and diagnosis',
    'inbox-messages': 'Messages',
    'inbox-limits': 'Execution',
    'inbox-rights': 'Communication',
    'inbox-mcp': 'Connections and diagnosis',
    autopilot: 'Autopilot',
    workflow: 'Board',
    'workflow-templates': 'Templates',
    extensions: 'Extensions'
  },
  folderScope: 'This folder',
  filter: 'Filter settings',
  noHits: 'No setting',
  section: 'Section',
  closeButton: 'Closing the window',
  closeButtons: { tray: 'Hide in tray', quit: 'Quit the app' },
  trayMissing: 'No tray',
  ribbon: 'Ribbon',
  moveUp: (name: string) => `Move ${name} up`,
  moveDown: (name: string) => `Move ${name} down`,
  resetReader: 'Reset reading view',
  density: 'Density',
  workflowBase: 'Base folder',
  workflowColumns: 'Columns',
  edit: 'Edit',
  noLimit: 'No limit',
  range: (min: number, max: number) => `${min} to ${max}`,
  pending: 'Waiting',
  disableQuestion: (name: string) => `Turn off ${name}? Running sessions stay open.`,
  hiddenArea: 'Hidden',
  rules: 'Rules',
  resetDone: 'Reset',
  undo: 'Undo',
  allFolders: 'All folders',
  background: 'Keep running when the folder is closed',
  backgroundTitle: 'Background',
  backgroundMissing: 'Not available'
}

export type Words = typeof de

export const words = (): Words => (currentLanguage() === 'en' ? en : de)
