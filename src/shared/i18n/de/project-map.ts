import type { IdeaStatus, PrState, Stage } from '../../project-map'
import type { Priority } from '../../workflow/plan-trace'
export const projectMap = {
  locale: 'de-DE',
  noTime: 'Stand unbekannt',
  missingIdea: 'Unbekannte Idee',
  older: 'Auch Älteres',
  product: 'Im Studio öffnen',
  follow: 'fortgesetzt',
  failed: 'Projektkarte nicht verfügbar.',
  loading: 'Lade Projektkarte …',
  refresh: 'Erneut versuchen',
  title: 'Projektkarte',
  views: { map: 'Karte', list: 'Liste' },
  zoom: { label: 'Zoom', out: 'Weit', in: 'Nah' },
  needsYou: (count: number): string => (count === 1 ? '1 braucht dich' : `${count} brauchen dich`),
  noneNeedsYou: 'Keine braucht dich',
  stages: {
    idea: 'Idee',
    feature: 'Feature',
    ticket: 'Ticket',
    session: 'Session',
    worktree: 'Worktree',
    pr: 'Pull Request'
  } satisfies Record<Stage, string>,
  idea: { open: 'offen', pursued: 'verfolgt', done: 'umgesetzt', dropped: 'verworfen' } satisfies Record<
    IdeaStatus,
    string
  >,
  column: {
    inbox: 'Eingang',
    clarify: 'Klären',
    ready: 'Bereit',
    build: 'Bauen',
    verify: 'Nachprüfen',
    closed: 'Geschlossen'
  } as Record<string, string>,
  provider: { claude: 'Claude Code', codex: 'Codex', gemini: 'Gemini', ollama: 'Ollama' } as Record<string, string>,
  worktree: {
    missing: 'fehlt',
    unknown: 'unbekannt',
    clean: 'sauber',
    dirty: 'Änderungen',
    ahead: (n: number) => `${n} voraus`,
    merged: 'zusammengeführt'
  },
  pr: {
    closed: 'geschlossen',
    open: 'offen',
    'ci-red': 'CI rot',
    'ci-green': 'CI grün',
    merged: 'gemergt'
  } satisfies Record<PrState, string>,
  asOf: (time: string): string => `Stand ${time}`,
  fork: 'abgezweigt',
  started: 'gestartet',
  forkOf: (title: string): string => `abgezweigt aus ${title}`,
  startedFrom: (title: string): string => `gestartet aus ${title}`,
  automatic: 'automatisch',
  subagents: (n: number): string => (n === 1 ? '1 Subagent' : `${n} Subagents`),
  folded: (n: number): string => `${n} erledigt`,
  done: 'erledigt',
  openTickets: (n: number): string => `${n} offen`,
  more: (n: number): string => `${n} weitere`,
  endedSessions: (n: number): string => `${n} beendet`,
  dropped: (n: number): string => `${n} verworfen`,
  hideOverview: 'Übersicht ausblenden',
  showOverview: 'Übersicht einblenden',
  withoutIdea: 'Ohne Idee',
  outcome: 'Stand',
  noFeature: 'kein Feature',
  noTicket: 'keine Tickets',
  summary: {
    tickets: (n: number): string => (n === 1 ? '1 Ticket' : `${n} Tickets`),
    sessions: (n: number): string => (n === 1 ? '1 Session' : `${n} Sessions`),
    prs: (n: number): string => (n === 1 ? '1 Pull Request' : `${n} Pull Requests`)
  },
  details: {
    origin: 'Herkunft',
    result: 'Daraus',
    open: 'Öffnen',
    close: 'Auswahl aufheben',
    lineage: 'Nur Herkunft und Folgen'
  },
  plan: {
    failed: 'Pläne nicht lesbar',
    priority: { muss: 'muss', soll: 'soll', kann: 'kann' } satisfies Record<Priority, string>,
    noPriority: 'ohne Rang',
    noSource: 'ohne Quelle',
    noTicket: 'kein Ticket',
    dropped: 'gestrichen',
    noCriteria: 'keine Kriterien',
    proven: (proven: number, total: number): string => `${proven} von ${total} belegt`,
    gates: 'Gates',
    noGates: 'keine eingetragen',
    verdict: {
      erfüllt: 'erfüllt',
      'nicht erfüllt': 'nicht erfüllt',
      übersprungen: 'übersprungen',
      offen: 'offen',
      erreicht: 'erreicht',
      teilweise: 'teilweise',
      verfehlt: 'verfehlt',
      unbekannt: 'unbekannt'
    } as Record<string, string>,
    noVerdict: 'ohne Urteil',
    noEvidence: 'ohne Beleg',
    noReason: 'ohne Grund',
    outcome: 'Wirkung'
  },
  empty: 'Noch keine Ideen und Features.',
  overview: 'Übersicht der Karte',
  list: { name: 'Name', kind: 'Art', status: 'Status', provider: 'Anbieter' }
}

export type MapTexts = typeof projectMap
