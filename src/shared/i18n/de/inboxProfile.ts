import type { AgentHalt, AgentPredicate, AgentStatus } from '../../contract/minimap-agents'
/** Die beiden Vorgaben der Rollenwahl liest die Inbox aus dem Kern (`agentDefaults`, erweiterungen/26). */
import { agentDefaults } from './agentDefaults'
import { inboxProfileLink } from './inbox-profile-link'
export const inboxProfile = {
  ...inboxProfileLink,
  reviewRoles: 'Rollen prüfen',
  waitingRoles: (count: number) =>
    count === 1 ? 'Eine Rolle wartet auf Freigabe.' : count + ' Rollen warten auf Freigabe.',
  reviewHint: 'Geänderte Rollen und Anbieter unter Kommunikation für die Ausführung freigeben.',
  reviewed: 'Keine ungeprüften Rollen.',
  reviewFailed: 'Rollen konnten nicht bestätigt werden. Bitte neu laden.',
  before: 'Bisher freigegeben',
  after: 'Neue Rolle',
  includeOpen: 'Diese Rechte auch für offene Aufträge übernehmen',
  approveRole: 'Rolle freigeben',
  none: 'Keine Vorlage',
  mailbox: 'Nur Postfach',
  continue: 'Profil bearbeiten',
  advanced: 'Modell und Vorlage',
  preview: 'Markdown-Vorschau',
  abilities: 'Fähigkeiten',
  team: 'Kommunikation',
  matrix: 'Kontaktmatrix',
  newTeam: 'Team anlegen',
  reviewTeam: 'Auswahl prüfen',
  applyTeam: 'Freigeben und speichern',
  deadEnd: 'Kein Rückweg zu mir',
  created: 'Gespeichert',
  existing: 'Bereits vorhanden',
  teams: { review: 'Review', development: 'Entwicklung', documentation: 'Dokumentation', custom: 'Individuell' },
  me: 'Nur mit mir',
  selected: 'Ausgewählte Ziele',
  all: 'Alle berechtigten Agenten',
  color: 'Akzent',
  symbol: 'Zeichen',
  accent: { neutral: 'Neutral', teal: 'Türkis', violet: 'Violett', stone: 'Stein', moss: 'Moos' },
  rightsTitle: 'Erweiterte Rechte freigeben?',
  allow: 'Freigeben und speichern',
  search: 'Agenten durchsuchen',
  allProviders: 'Alle Anbieter',
  agent: 'Agent',
  status: 'Status',
  address: 'Adresse',
  temporary: 'Temporär',
  promote: 'Als Profil übernehmen',
  work: 'Offene Aufträge',
  open: 'Profil anzeigen',
  sort: 'Nach Name sortieren',
  details: 'Agentenprofil',
  availability: {
    available: 'Verfügbar',
    busy: 'Beschäftigt',
    manual: 'Manuell',
    paused: 'Pausiert',
    offline: 'Nicht verfügbar',
    disabled: 'Deaktiviert',
    mailbox: 'Nur Postfach'
  },
  /**
   * Ein Minimap-Agent (agents-actors-and-personas/71): sein Status und „Warum?“ zum letzten Beschluss.
   * Die Oberfläche nennt den Anbieter, nie das Big-Brain (E253).
   */
  minimapAgent: {
    /** Wofür der mitgelieferte Agent da ist; sein Profil im Kern hat keinen Text (REL-8). */
    description: 'Beantwortet Fragen zu dem, was du gerade siehst.',
    connect: 'Claude Code anmelden',
    why: 'Warum?',
    status: {
      waiting: 'Wartet',
      thinking: 'Denkt',
      'brain-failed': 'Claude Code ausgefallen',
      'delivery-failed': 'Antwort nicht zugestellt',
      'behavior-invalid': 'Verhalten fehlerhaft',
      inactive: 'Nicht aktiviert',
      halted: 'Angehalten',
      'journal-unavailable': 'Journal nicht verfügbar'
    } satisfies Record<AgentStatus, string>,
    /** Warum die Inbox ihn anhält und was dagegen hilft (AGENT-25, AGENT-35): nach dem Status und unter der Nachricht. */
    halts: {
      'delivery-journal-unavailable':
        'Das Journal der Zustellung ist nicht verfügbar. Starte Minimap neu. Bleibt es dabei, steht der Zustand des Journals in den Einstellungen unter „Verbindungen und Diagnose“.',
      'delivery-waiting':
        'Der Ordner ist gerade gesperrt, etwa während eines Commits. Minimap versucht es von selbst erneut.'
    } satisfies Record<AgentHalt, string>,
    step: (what: string, outcome: string) => `${what}: ${outcome}`,
    holds: { yes: 'ja', no: 'nein' },
    facts: {
      'message-received': 'Nachricht eingegangen',
      'message-unanswered': 'Nachricht unbeantwortet',
      'brain-connected': 'Claude Code verfügbar',
      'thought-ended': 'Gedanke beendet',
      'thought-succeeded': 'Gedanke mit Antwort'
    } satisfies Record<AgentPredicate, string>,
    actions: { read: 'Ansicht lesen', reply: 'Antworten', think: 'Denken', wait: 'Warten' },
    outcomes: { success: 'erledigt', failure: 'nicht möglich', running: 'läuft' }
  },
  presets: {
    chiefOfStaff: [agentDefaults.chiefOfStaff.title, agentDefaults.chiefOfStaff.instructions],
    orchestrator: [agentDefaults.orchestrator.title, agentDefaults.orchestrator.instructions],
    architecture: ['Architektur', 'Entwirf eine Lösung und benenne offene Entscheidungen.'],
    review: ['Review', 'Prüfe die Änderungen und veröffentliche das Ergebnis.'],
    test: ['Test', 'Prüfe die Abnahmekriterien und melde reproduzierbare Fehler.'],
    implementation: ['Implementierung', 'Setze den Auftrag um und dokumentiere die geprüften Änderungen.'],
    research: ['Recherche', 'Sichte Primärquellen und belege deine Ergebnisse.'],
    documentation: ['Dokumentation', 'Aktualisiere die Dokumentation und prüfe die Beispiele.'],
    coordination: ['Koordination', 'Ordne die Arbeit, kläre Abhängigkeiten und melde offene Entscheidungen.']
  },
  countIn: (count: number) => `${count} in`,
  name: 'Name',
  id: 'ID',
  newId: 'neu',
  description: 'Beschreibung',
  prompt: 'Rollenprompt',
  provider: 'Anbieter',
  providerModel: (provider: string, model: string) => `${provider} · ${model}`,
  model: 'Modell',
  effort: 'Aufwand',
  template: 'Vorlage',
  optional: 'optional',
  noTemplate: '–',
  activation: 'Aktivierung',
  capability: 'Rechte',
  targets: 'Darf schreiben an',
  /** Der Nutzer als Ziel in „Darf schreiben an“. */
  you: 'dich',
  models: { default: 'Standard', fable: 'Fable 5.2', opus: 'Opus 5.5', sonnet: 'Sonnet 5.5', haiku: 'Haiku 5.5' },
  efforts: { default: 'Standard', low: 'Niedrig', medium: 'Mittel', high: 'Hoch', xhigh: 'Sehr hoch', max: 'Maximal' },
  capabilities: { 'read-only': 'nur lesen', workspace: 'bearbeiten', full: 'eigene Einstellungen' },
  edit: 'Bearbeiten',
  openFile: 'Datei öffnen',
  save: 'Speichern',
  cancel: 'Abbrechen',
  close: 'Schließen',
  invalid: 'Profil ungültig',
  diagnostics: {
    'invalid-frontmatter': 'Kopf ungültig',
    'unsupported-version': 'Unbekannte Profilversion',
    'invalid-fields': 'Feld ungültig',
    'id-mismatch': 'Dateiname und ID passen nicht zusammen',
    'unsafe-reference': 'Verweis liegt außerhalb des Ordners',
    'missing-reply': 'Zugehörige Nachricht fehlt',
    'duplicate-id': 'ID schon vorhanden',
    'message-changed': 'Nachricht wurde bearbeitet'
  }
}
