/**
 * Texte, die der Katalog noch nicht hat. Beim Bau ziehen sie nach `src/shared/i18n/{de,en}/remote.ts` um; bis dahin nur
 * Deutsch. Was es schon gibt (Statuswörter, PR-Stufen, „In neuem Chat fortsetzen“), kommt aus dem Katalog.
 */
import type { CheckState, Lane, Place, Progress } from './modell'

export const texte = {
  tabs: { idea: 'Idee', sessions: 'Sessions', prs: 'Backlog', device: 'Gerät' },
  idea: {
    heading: 'Was soll entstehen?',
    placeholder: 'Idee oder gewünschtes Ergebnis',
    begin: 'Besprechen',
    talking: 'Im Gespräch',
    ready: 'Entwurf vollständig',
    view: 'Ansicht',
    another: 'Neue Idee',
    show: 'Entwurf ansehen',
    noDraft: 'Noch kein Entwurf',
    left: (count: number): string => (count === 1 ? 'Letzte Frage' : `Noch ${count} Fragen`),
    unanswered: (count: number): string => (count === 1 ? '1 Frage offen' : `${count} Fragen offen`),
    talk: 'Gespräch',
    draft: 'Entwurf',
    recommended: 'Empfohlen',
    own: 'Eigene Antwort',
    answer: 'Antworten',
    outcome: 'Ergebnis',
    decisions: 'Entscheidungen',
    open: 'Offene Fragen',
    public: 'öffentlich',
    private: 'privat',
    publish: 'Draft-PR anlegen'
  },
  autopilot: {
    give: 'An Autopilot geben',
    queued: 'Wartet auf Autopilot',
    running: 'Autopilot arbeitet',
    question: 'Autopilot braucht dich',
    takeBack: 'Zurücknehmen',
    from: (number: number, title: string): string => `Frage zu #${number} ${title}`
  },
  lane: {
    question: 'Braucht dich',
    running: 'Autopilot arbeitet',
    queued: 'Wartet auf Autopilot',
    review: 'Zur Prüfung',
    open: 'In Arbeit'
  } satisfies Record<Lane, string>,
  tickets: ({ done, total }: Progress): string => `${done} von ${total} Tickets gebaut`,
  count: { tickets: (count: number): string => (count === 1 ? '1 Ticket' : `${count} Tickets`) },
  synced: (seconds: number): string => `GitHub vor ${seconds} s`,
  retry: 'Erneut versuchen',
  failed: { publish: 'GitHub nicht erreichbar, kein Draft-PR angelegt', handOver: 'GitHub nicht erreichbar, nicht übergeben' },
  message: 'Nachricht',
  noProject: 'Kein Projekt geöffnet',
  allProjects: 'Alle Projekte',
  project: 'Projekt',
  newSession: 'Neue Session',
  start: 'Session starten',
  starting: 'Startet …',
  back: 'Zurück',
  details: 'Details',
  place: {
    chat: 'Chat',
    terminal: 'Terminal in Minimap',
    external: 'Im Terminal',
    vscode: 'In VS Code',
    desktop: 'In der Claude-Desktop-App'
  } satisfies Record<Place, string>,
  readOnly: 'Nur lesen',
  closedProject: 'Projekt nicht geöffnet',
  noRight: 'Gerät nicht freigeschaltet',
  toDevice: 'Rechte ansehen',
  history: 'Verlauf',
  terminal: 'Terminal',
  fields: { place: 'Ort', model: 'Modell', access: 'Berechtigungen', branch: 'Branch', folder: 'Arbeitsordner' },
  prompt: 'Auftrag',
  provider: 'Anbieter',
  effort: 'Aufwand',
  worktree: { main: 'Hauptordner', new: 'Neuer Worktree', pr: 'Worktree des Pull Requests' },
  pr: 'Pull Request',
  none: 'Ohne',
  handover: 'Aus Session übernehmen',
  parts: { ask: 'Letzte Nachricht', latest: 'Letzte Antwort', files: 'Geänderte Dateien' },
  interrupt: 'Unterbrechen',
  signedOut: 'nicht angemeldet',
  noPrs: 'Keine Pull Requests in den offenen Projekten',
  ci: { passed: 'CI grün', failed: 'CI rot', running: 'CI läuft' } satisfies Record<CheckState, string>,
  check: { passed: 'Bestanden', failed: 'Fehlgeschlagen', running: 'Läuft' } satisfies Record<CheckState, string>,
  sessionsHere: 'Laufende Sessions',
  startForPr: 'Auftrag zu diesem Pull Request',
  ticketsHeading: 'Tickets',
  open: 'Offen',
  noComments: 'Keine Kommentare',
  connection: 'Verbindung',
  connected: 'Verbunden',
  computer: 'Rechner',
  code: 'Kennung',
  until: 'Gekoppelt bis',
  rights: 'Rechte dieses Geräts',
  allowed: 'Erlaubt',
  off: 'Aus',
  right: {
    read: 'Sessions und Pull Requests lesen',
    send: 'Aufträge senden',
    control: 'Freigaben und Terminaleingaben',
    start: 'Sessions starten'
  },
  asOf: 'Stand 11:04',
  minutes: (value: number): string => {
    if (value < 1) return 'jetzt'
    if (value < 60) return `vor ${value} min`
    if (value < 1440) return `vor ${Math.round(value / 60)} h`
    return `vor ${Math.round(value / 1440)} d`
  },
  files: (count: number): string => (count === 1 ? '1 Datei' : `${count} Dateien`),
  commits: (count: number): string => (count === 1 ? '1 Commit' : `${count} Commits`)
}
