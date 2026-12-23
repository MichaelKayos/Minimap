/**
 * Die Wörter des Programms `minimap` (agenten-zugriff/16): Hilfe und Gründe als Wort, wenn `--json` fehlt. Die
 * Beschreibungen der Befehle kommen aus dem Katalog der Agenten-API (englisch, für das Modell), nicht von hier.
 */
import type { AgentCatalogReason } from '../../agent-api/catalog'

/**
 * Die Gründe der CLI: die des Katalogs, `out-failed` (das Bild ließ sich nicht schreiben) und die Gründe der Klassen
 * „nicht da“ und „Konflikt“, die erst Operationen späterer Anwendungsfälle geben (`not-found`, `revision-changed`).
 */
type AgentCliReason = AgentCatalogReason | 'out-failed' | 'not-found' | 'revision-changed'

/**
 * Je Grund ein Wort: die allgemeinen (`AGENT_API_REASONS`) und die der Operationen. Die Schlüssel sind geschlossen,
 * damit der englische Katalog dieselben nennt; ein Grund einer neueren App ohne Wort zeigt die Kennung.
 */
const reasons: Readonly<Record<AgentCliReason, string>> = {
  'unknown-operation': 'Befehl unbekannt',
  'invalid-input': 'Eingabe ungültig',
  'no-caller': 'Aufrufer unbekannt',
  'no-access': 'kein Zugriff',
  'access-pending': 'Zugriff angefragt',
  'access-expired': 'Zugriff abgelaufen',
  'access-revoked': 'Zugriff beendet',
  'outside-scope': 'andere Umgebung',
  'user-active': 'Nutzer arbeitet',
  'app-not-running': 'Minimap läuft nicht',
  'server-disabled': 'Server minimap aus',
  'api-version-mismatch': 'Fassung passt nicht',
  'reply-too-large': 'Antwort zu groß',
  'operation-failed': 'fehlgeschlagen',
  'no-window': 'kein Fenster',
  'window-hidden': 'Fenster verborgen',
  'not-found': 'nicht gefunden',
  'capture-failed': 'Aufnahme fehlgeschlagen',
  'revision-changed': 'Konflikt',
  'out-failed': 'Bild nicht geschrieben'
}

export const agentCli = {
  usage: 'Aufruf',
  commands: 'Befehle',
  options: 'Optionen',
  none: 'keine',
  fixed: {
    json: 'Antwort als eine Zeile JSON',
    folder: 'Ordner des Aufrufs (Vorgabe: Arbeitsordner)',
    out: 'Bild in diese Datei, - für stdout',
    help: 'Hilfe'
  },
  reasons
}
