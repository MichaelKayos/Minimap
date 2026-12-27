/**
 * Zustände und Randfälle des Clickdummys mcp-server/02. Ein Zustand setzt Endpunkt, aufgeklappten Server, Projektdatei
 * und offenen Dialog; danach ändern Klicks sie, bis zum nächsten Wechsel des Zustands. Endpunkt und Server zeigt seit
 * 07 die echte Gruppe (endpunkt.ts), *Im Projekt* seit 08 (projekt.ts), *stdio* seit 09 mit dem Teil der Inbox.
 */
import type { EdgeCase } from '@clickdummy/kit'
import type { McpEndpointState } from '@src/shared/mcp/endpoint'
import { allAs, DEFAULT_PORT, type EntryState, type SharedServer } from './daten'

export const states: Record<string, string> = {
  aus: 'Endpunkt aus (ab Werk)',
  startet: 'Endpunkt startet',
  laeuft: 'Läuft auf Port 47615, 2 Clients',
  details: 'Server aufgeklappt: Werkzeuge, Clients, Aufrufe',
  'server-aus': 'Server „inbox“ aus',
  'port-belegt': 'Port belegt',
  gestoppt: 'Endpunkt gestoppt',
  'token-erneuern': 'Rückfrage „Token erneuern“',
  'nicht-eingerichtet': 'Im Projekt: nicht eingerichtet',
  einrichten: 'Diff-Dialog „Einrichten …“',
  eingerichtet: 'Im Projekt: eingerichtet',
  entfernen: 'Diff-Dialog „Entfernen …“',
  abweichend: 'Im Projekt: abweichend',
  'abweichend-dialog': 'Diff-Dialog für den abweichenden Eintrag',
  'ohne-ordner': 'Kein Ordner offen',
  stdio: 'Ohne laufende App (stdio) aufgeklappt',
  'inbox-verweis': 'Inbox-Einstellungen: Verweis auf „MCP-Server“, Zugriffe',
  hinweis: 'Ruhiger Hinweis „Port belegt“ beim Start der App'
}

export type Dialog = 'renew' | 'setup' | 'remove'

export interface Scenario {
  endpoint: McpEndpointState
  /** Der aufgeklappte Server. */
  expanded?: SharedServer | 'studio'
  /** Abgeschaltete Server. */
  disabled?: SharedServer[]
  /** Die Einträge in jeder Projektdatei; fehlt er, ist kein Ordner offen. */
  project?: Record<SharedServer, EntryState>
  dialog?: Dialog
  /** *Ohne laufende App (stdio)* aufgeklappt. */
  stdio?: boolean
  /** Die Seite Inbox, Einstellungen › MCP und Verbindungen, statt der Gruppe. */
  inboxLink?: boolean
  /** Raster statt Einstellungen, mit dem Hinweis beim Start. */
  notice?: boolean
}

const running: McpEndpointState = { state: 'running', port: DEFAULT_PORT }
const missing = allAs('missing')

const scenarios: Record<string, Scenario> = {
  aus: { endpoint: { state: 'off' }, project: missing },
  startet: { endpoint: { state: 'starting', port: DEFAULT_PORT }, project: missing },
  laeuft: { endpoint: running, project: missing },
  details: { endpoint: running, expanded: 'extensions', project: missing },
  'server-aus': { endpoint: running, disabled: ['inbox'], project: missing },
  'port-belegt': { endpoint: { state: 'port-in-use', port: DEFAULT_PORT }, project: missing },
  gestoppt: { endpoint: { state: 'stopped' }, project: missing },
  'token-erneuern': { endpoint: running, project: missing, dialog: 'renew' },
  'nicht-eingerichtet': { endpoint: running, project: missing },
  einrichten: { endpoint: running, project: missing, dialog: 'setup' },
  eingerichtet: { endpoint: running, project: allAs('configured') },
  entfernen: { endpoint: running, project: allAs('configured'), dialog: 'remove' },
  abweichend: { endpoint: running, project: { extensions: 'modified', inbox: 'configured' } },
  'abweichend-dialog': { endpoint: running, project: { extensions: 'modified', inbox: 'configured' }, dialog: 'setup' },
  'ohne-ordner': { endpoint: running },
  stdio: { endpoint: { state: 'off' }, project: missing, stdio: true },
  'inbox-verweis': { endpoint: { state: 'off' }, project: missing, inboxLink: true },
  hinweis: { endpoint: { state: 'port-in-use', port: DEFAULT_PORT }, project: missing, notice: true }
}

/** Die Zustände, die auf einen Abschnitt rollen statt auf den Anfang der Gruppe. */
export const sectionOf: Record<string, string> = {
  details: 'servers',
  'nicht-eingerichtet': 'project',
  eingerichtet: 'project',
  abweichend: 'project',
  'ohne-ordner': 'project',
  stdio: 'stdio'
}

export const scenarioOf = (state: string): Scenario => scenarios[state] ?? scenarios['aus']!

export const edgeCases: Record<string, EdgeCase> = {
  'keine-datei': { label: 'Die Projektdateien fehlen im Ordner' },
  'lange-namen': { label: 'Sehr langer Client-Name' },
  'inbox-aus': { label: 'Inbox in der Liste der Erweiterungen aus: ohne Abschnitt stdio' }
}

export const hint =
  'Einstellungen › MCP-Server steht unter „Erweiterungen“ in der Gliederung. Endpunkt und Server sind die echte ' +
  'Gruppe (seit 07) über den falschen Transport; Starten, Stoppen, Schalter, „Token erneuern …“, „Einrichten …“ und ' +
  '„Entfernen …“ schreiben nichts, stehen aber im Protokoll unten. „Starten“ trifft mit dem Zustand „Port belegt“ ' +
  'wieder auf den belegten Port. Lastdaten: zwölf Clients und 200 Aufrufe je Server. Windows-Form der Token-Zeile ' +
  'mit host=win32.'
