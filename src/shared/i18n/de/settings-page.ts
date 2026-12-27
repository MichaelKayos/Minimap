import { providerSettings } from './provider-settings'

/**
 * Die Seite „Einstellungen“ (app-rahmen/75, neu aufgebaut in app-rahmen/84): Gruppen und Abschnitte der Gliederung,
 * Filter, Auswahlfeld und die Wörter der Abschnitte. Die Wörter der Abschnitte aus Welle 2 (app-rahmen/85 bis 90)
 * stehen schon hier, damit nur ein Ticket den Katalog der Seite umbaut.
 */
export const settingsPage = {
  /** Die Gruppen der Gliederung; „Anbieter“ ist der Titel des früheren Dialogs (app-rahmen/76). */
  groups: {
    general: 'Allgemein',
    documents: 'Dokumente',
    /** `ENVIRONMENT.md` des offenen Ordners (ADR 0038). */
    'environment-file': 'Ordner',
    providers: providerSettings.title,
    inbox: 'Inbox',
    /** Die Aktivierung der Entscheidungen in diesem Ordner (agent-driven-interactions/10). */
    interactions: 'Entscheidungen',
    autopilot: 'Autopilot',
    workflow: 'Workflow',
    /** Die Liste der Erweiterungen (erweiterungen/07, Abnahme 06). */
    extensions: 'Erweiterungen',
    /** Der MCP-Endpunkt und seine Server (mcp-server/07, Q7; Entscheidung 17). */
    'mcp-server': 'MCP-Server'
  },
  /** Die Abschnitte; eine Gruppe ohne Unterpunkte zeigt ihren eigenen Namen. */
  sections: {
    general: 'Allgemein',
    documents: 'Dokumente',
    'environment-file': 'Ordner',
    providers: 'Vorgaben',
    /** Die Kontenliste (mehrere-konten/06). */
    accounts: 'Konten',
    connections: 'Verbindungen und Diagnose',
    /** Der Aufruf je Anbieter (cli-aufrufe/10). */
    calls: 'Aufruf',
    /** Der Eintrag Ollama (ollama-integration/09, G23). */
    ollama: providerSettings.ollama,
    'inbox-messages': 'Nachrichten',
    'inbox-execution': 'Ausführung',
    'inbox-communication': 'Kommunikation',
    'inbox-connections': 'Verbindungen und Diagnose',
    interactions: 'Entscheidungen',
    autopilot: 'Autopilot',
    workflow: 'Board',
    'workflow-templates': 'Vorlagen',
    extensions: 'Erweiterungen',
    'mcp-server': 'MCP-Server'
  },
  /** Die Geltung als Wort (Entscheidungen 2 und 16). */
  folderScope: 'Dieser Ordner',
  /** Die Geltung des Reiters „Prompt-Texte“: app-weit (cli-aufrufe/25, Q39). */
  machineScope: 'Dieser Rechner',
  /**
   * Die Zeile der Gruppe „Entscheidungen“ (agent-driven-interactions/10): Sie gehört der Seite, damit der Filterindex
   * ohne den Katalog der Erweiterung auskommt.
   */
  interactionsFolder: 'Entscheidungen in diesem Ordner',
  allFolders: 'Alle Ordner',
  filter: 'Einstellungen filtern',
  noHits: 'Keine Einstellung',
  /** Das Auswahlfeld ohne Gliederung. */
  section: 'Abschnitt',
  /** Allgemein (app-rahmen/85). */
  closeWindow: 'Fenster schließen',
  closeChoices: { tray: 'In den Tray', quit: 'App beenden' },
  trayMissing: 'Kein Tray',
  ribbon: 'Ribbon',
  moveUp: (name: string) => `${name} nach oben`,
  moveDown: (name: string) => `${name} nach unten`,
  hiddenArea: 'Ausgeblendet',
  /** Dokumente (app-rahmen/85). */
  resetReader: 'Lesedarstellung zurücksetzen',
  resetDone: 'Zurückgesetzt',
  undo: 'Rückgängig',
  /** Ein ungültiges Zahlenfeld nennt seinen Bereich als Wort. */
  range: (min: number, max: number) => `${min} bis ${max}`,
  noLimit: 'Ohne Grenze',
  /** Anbieter (app-rahmen/86): Rückfrage in der Zeile beim Abschalten (Entscheidung 4). */
  pending: 'Wartet',
  disableQuestion: (name: string) => `${name} abschalten? Laufende Sessions bleiben offen.`,
  rules: 'Regeln',
  /** Inbox (app-rahmen/87). */
  density: 'Dichte',
  background: 'Weiter ausführen, wenn der Ordner geschlossen ist',
  backgroundTitle: 'Hintergrundbetrieb',
  backgroundMissing: 'Nicht verfügbar',
  /** Autopilot (app-rahmen/89): das Zustandswort des Abschnitts. */
  notSaved: 'Nicht gespeichert',
  saveFailed: (error: string) => `Nicht gespeichert: ${error}`,
  notLoaded: 'Nicht geladen',
  /** Freigaben externer Bilder (Dokumente). */
  images: 'Freigaben externer Bilder',
  decisions: { allow: 'Erlaubt', block: 'Blockiert' },
  remove: 'Entfernen',
  removeHost: (host: string) => `Freigabe für ${host} entfernen`,
  noImages: 'Keine Freigaben',
  contextHints: 'Kontexthinweise',
  contextHint: { 0: 'Dezent (%)', 1: 'Übergabe anbieten (%)', 2: 'Deutlich (%)' }
}

export type SettingsPageMessages = typeof settingsPage
