/**
 * Entwurf des Katalogs der Projektkarte, de und en in derselben Form. Beim Bau zieht er nach
 * `src/shared/i18n/de/project-map.ts` und `src/shared/i18n/en/project-map.ts`; der Clickdummy ändert den Katalog der App
 * nicht. Die Wörter für den Status einer Session kommen aus dem echten Katalog (`m().status.session`).
 */
import type { Column, IdeaStatus, PrState, Provider, Stage } from './daten'

const de = {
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
  idea: { open: 'offen', pursued: 'verfolgt', done: 'umgesetzt', dropped: 'verworfen' } satisfies Record<IdeaStatus, string>,
  column: {
    inbox: 'Eingang',
    clarify: 'Klären',
    ready: 'Bereit',
    build: 'Bauen',
    verify: 'Nachprüfen',
    closed: 'Geschlossen'
  } satisfies Record<Column, string>,
  provider: { claude: 'Claude Code', codex: 'Codex', gemini: 'Gemini', ollama: 'Ollama' } satisfies Record<Provider, string>,
  worktree: { clean: 'sauber', dirty: 'Änderungen', ahead: (n: number) => `${n} voraus`, merged: 'zusammengeführt' },
  pr: { open: 'offen', 'ci-red': 'CI rot', 'ci-green': 'CI grün', merged: 'gemergt' } satisfies Record<PrState, string>,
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
  empty: 'Noch keine Ideen und Features.',
  overview: 'Übersicht der Karte',
  list: { name: 'Name', kind: 'Art', status: 'Status', provider: 'Anbieter' }
}

export type MapTexts = typeof de

const en: MapTexts = {
  title: 'Project map',
  views: { map: 'Map', list: 'List' },
  zoom: { label: 'Zoom', out: 'Wide', in: 'Detail' },
  needsYou: (count) => (count === 1 ? '1 needs you' : `${count} need you`),
  noneNeedsYou: 'None needs you',
  stages: { idea: 'Idea', feature: 'Feature', ticket: 'Ticket', session: 'Session', worktree: 'Worktree', pr: 'Pull request' },
  idea: { open: 'open', pursued: 'pursued', done: 'done', dropped: 'dropped' },
  column: { inbox: 'Inbox', clarify: 'Clarify', ready: 'Ready', build: 'Build', verify: 'Review', closed: 'Closed' },
  provider: { claude: 'Claude Code', codex: 'Codex', gemini: 'Gemini', ollama: 'Ollama' },
  worktree: { clean: 'clean', dirty: 'changes', ahead: (n) => `${n} ahead`, merged: 'merged' },
  pr: { open: 'open', 'ci-red': 'CI red', 'ci-green': 'CI green', merged: 'merged' },
  asOf: (time) => `as of ${time}`,
  fork: 'forked',
  started: 'started',
  forkOf: (title) => `forked from ${title}`,
  startedFrom: (title) => `started from ${title}`,
  automatic: 'automatic',
  subagents: (n) => (n === 1 ? '1 subagent' : `${n} subagents`),
  folded: (n) => `${n} done`,
  done: 'done',
  openTickets: (n) => `${n} open`,
  more: (n) => `${n} more`,
  endedSessions: (n) => `${n} ended`,
  dropped: (n) => `${n} dropped`,
  hideOverview: 'Hide overview',
  showOverview: 'Show overview',
  withoutIdea: 'Without idea',
  outcome: 'Progress',
  noFeature: 'no feature',
  noTicket: 'no tickets',
  summary: {
    tickets: (n) => (n === 1 ? '1 ticket' : `${n} tickets`),
    sessions: (n) => (n === 1 ? '1 session' : `${n} sessions`),
    prs: (n) => (n === 1 ? '1 pull request' : `${n} pull requests`)
  },
  details: { origin: 'Origin', result: 'Led to', open: 'Open', close: 'Clear selection', lineage: 'Only origin and results' },
  empty: 'No ideas and features yet.',
  overview: 'Map overview',
  list: { name: 'Name', kind: 'Kind', status: 'Status', provider: 'Provider' }
}

export const mapTexts = (language: string): MapTexts => (language === 'en' ? en : de)
