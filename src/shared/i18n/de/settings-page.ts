import { providerSettings } from './provider-settings'

/** Die Seite „Einstellungen“ (app-rahmen/75); die Überschrift ist `sidebar.ribbon.settings`. */
export const settingsPage = {
  /** Die Gruppen der Seite und der Gliederung; „Anbieter“ ist der Titel des früheren Dialogs (app-rahmen/76). */
  groups: {
    general: 'Allgemein',
    documents: 'Dokumente',
    providers: providerSettings.title,
    folder: 'Dieser Ordner',
    /** Die Liste der Erweiterungen, am Ende der Seite (erweiterungen/07, Abnahme 06). */
    extensions: 'Erweiterungen',
    /** Der MCP-Endpunkt und seine Server, direkt nach den Erweiterungen (mcp-server/07, Q7). */
    'mcp-server': 'MCP-Server'
  },
  /** Welche Bereiche das Ribbon zeigt (app-rahmen/77). */
  ribbonAreas: 'Bereiche in der Leiste',
  images: 'Freigaben externer Bilder',
  decisions: { allow: 'Erlaubt', block: 'Blockiert' },
  remove: 'Entfernen',
  removeHost: (host: string) => `Freigabe für ${host} entfernen`,
  noImages: 'Keine Freigaben',
  autopilot: 'Autopilot-Einstellungen',
  contextHints: 'Kontexthinweise',
  contextHint: { 0: 'Dezent (%)', 1: 'Übergabe anbieten (%)', 2: 'Deutlich (%)' },
  closeButton: {
    label: 'Knopf Schließen',
    tray: 'In den Tray',
    quit: 'Beenden',
    /** Ohne Symbol im Statusbereich (ADR 0025, app-rahmen/81): ruhig, als Wort. */
    unavailable:
      'Nicht verfügbar: Dieser Desktop zeigt keinen Statusbereich. Der Knopf beendet die App, wie bei „Beenden“.'
  }
}

export type SettingsPageMessages = typeof settingsPage
