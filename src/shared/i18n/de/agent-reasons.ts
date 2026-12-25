/**
 * Je Grund der Agenten-API ein Wort (agenten-zugriff/24), eine Tabelle für die CLI `minimap` und Einstellungen ›
 * MCP-Server: die allgemeinen Gründe und die der Operationen des Kerns. Die Schlüssel sind geschlossen, damit der
 * englische Katalog dieselben nennt. Eine Kern-Erweiterung bringt ihre Wörter selbst mit (`reasonWords` in
 * `definePlugin`); gelesen wird beides über `reasonWords` (`src/shared/agent-api/reason-words.ts`).
 */
import type { COMMON_REASONS } from '../../agent-api/define-operation'
import type { KernelReason } from '../../agent-api/kernel-operations'

export const agentReasons: Readonly<Record<KernelReason | keyof typeof COMMON_REASONS, string>> = {
  'unknown-operation': 'Operation unbekannt',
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
  'extension-off': 'Erweiterung aus',
  'api-version-mismatch': 'Fassung passt nicht',
  'reply-too-large': 'Antwort zu groß',
  'operation-failed': 'fehlgeschlagen',
  'no-window': 'kein Fenster',
  'window-hidden': 'Fenster verborgen',
  'capture-failed': 'Aufnahme fehlgeschlagen',
  'not-visible': 'Stelle nicht im Bild',
  'no-previous-view': 'keine Ansicht davor',
  'model-invalid': 'Modell nicht lesbar',
  'incompatible-version': 'Fassung passt nicht',
  'model-full': 'Modell voll',
  'record-mismatch': 'Aufzeichnung weicht ab',
  'unknown-source': 'Quelle unbekannt',
  'unknown-event': 'Ereignis unbekannt',
  'invalid-filter': 'Filter ungültig',
  'invalid-inputs': 'Zuordnung ungültig',
  'missing-inputs': 'Eingabe fehlt',
  'invalid-pull-options': 'Angabe passt nicht zum Ereignis',
  'invalid-workflow': 'Workflow ungültig',
  'not-unattended': 'startet nicht unbeaufsichtigt',
  'could-loop': 'könnte sich selbst auslösen',
  sensitive: 'enthält ein Geheimnis',
  'invalid-name': 'Name nicht möglich',
  'name-taken': 'Name schon vergeben',
  'too-many-proposals': 'zu viele Vorschläge',
  'proposal-too-large': 'Vorschlag zu groß',
  'not-own': 'fremder Vorschlag',
  unavailable: 'nicht verfügbar',
  'not-found': 'nicht gefunden',
  'revision-changed': 'Konflikt'
}
