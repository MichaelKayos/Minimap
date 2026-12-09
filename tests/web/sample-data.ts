/**
 * Feste Beispieldaten für `npm run dev:web` (technik/85): ein Transport ohne
 * Hauptprozess, der die Oberfläche in einem Browser zeigt. Er beantwortet nur,
 * was die Ansichten zum Zeigen brauchen: Startseite, Umgebungsansicht mit einigen
 * Sessions, Explorer mit einem kleinen Baum, ein Terminal ohne Ausgabe, Board
 * mit einigen Tickets. Bewusst nicht: Terminals mit Ausgabe, Wächter, Schreiben
 * von Tickets, mehrere Fenster. Alles andere bekommt `undefined`.
 */
import type { Environment, RecentEnvironment } from '../../src/shared/environment'
import type { ExplorerEntry, ExplorerListing, PreviewUpdate } from '../../src/shared/explorer'
import { messagesFor } from '../../src/shared/i18n'
import type { Session } from '../../src/shared/session'
import type { SetupStatus } from '../../src/shared/setup/model'
import { defaultConfig } from '../../src/shared/workflow/config'
import type { Feature, Ticket, WorkflowConfigState, WorkflowSnapshot } from '../../src/shared/workflow/model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from '../../src/shared/workflow/prompt'
import { createFakeTransport, type FakeTransport } from '../support/fake-transport'

/** Welche Ansicht das Fenster zeigt: die Umgebung oder die Startseite ohne Umgebung. */
export type WebView = 'environment' | 'start'

const environment: Environment = { name: 'Nordlicht', path: '/beispiel/nordlicht' }
const recent: RecentEnvironment[] = [
  { ...environment, openedAt: Date.UTC(2026, 11, 8, 8, 0) },
  { name: 'Werkstatt', path: '/beispiel/werkstatt', openedAt: Date.UTC(2026, 11, 1, 8, 0) }
]

const hour = 60 * 60 * 1000
const sessions: Session[] = [
  {
    id: 'sitzung-1', cwd: environment.path, lastActivity: Date.UTC(2026, 11, 8, 7, 30), archived: false, status: 'needs-you',
    location: 'background', origin: 'app', waitingFor: 'permission prompt', title: 'Anmeldung prüfen', model: 'claude-sonnet-5-5',
    lastMessage: 'Darf ich die Tests ausführen?', recentMessages: ['Prüfe die Anmeldung.', 'Darf ich die Tests ausführen?'], subagents: []
  },
  {
    id: 'sitzung-2', cwd: environment.path, lastActivity: Date.UTC(2026, 11, 8, 6, 0), archived: false, status: 'running',
    location: 'background', origin: 'app', title: 'Board aufräumen', model: 'claude-opus-5-5',
    lastMessage: 'Ich sortiere die Tickets.', recentMessages: ['Ich sortiere die Tickets.'], subagents: []
  },
  {
    id: 'sitzung-3', cwd: environment.path, lastActivity: Date.UTC(2026, 11, 7, 12, 0), archived: false, status: 'free',
    location: 'nowhere', origin: 'cli', title: 'Erstes Konzept', model: 'claude-sonnet-5-5',
    lastMessage: 'Fertig.', recentMessages: ['Fertig.'], subagents: []
  },
  {
    id: 'sitzung-4', cwd: environment.path, lastActivity: Date.UTC(2026, 11, 5, 12, 0) - hour, archived: false, status: 'ended',
    location: 'nowhere', origin: 'app', title: 'Alte Aufgabe', lastMessage: 'Erledigt.', recentMessages: ['Erledigt.'], subagents: []
  }
]

const folder = (name: string): ExplorerEntry => ({ name, kind: 'folder' })
const file = (name: string): ExplorerEntry => ({ name, kind: 'file' })
const tree: Record<string, ExplorerEntry[]> = {
  '': [folder('.scratch'), folder('docs'), folder('src'), file('README.md')],
  '.scratch': [folder('anmeldung')],
  '.scratch/anmeldung': [folder('issues'), file('spec.md')],
  '.scratch/anmeldung/issues': [file('01-formular.md'), file('02-sitzung.md'), file('03-fehler.md')],
  docs: [file('aufbau.md')],
  src: [file('index.ts')]
}
const texts: Record<string, string> = {
  'README.md': '# Nordlicht\n\nBeispielprojekt für den Browser-Modus.\n',
  'docs/aufbau.md': '# Aufbau\n\nZwei Ordner, eine Idee.\n',
  'src/index.ts': 'export const nordlicht = 1\n'
}

const columns = messagesFor('de').workflow.defaultColumns
const config = defaultConfig(columns, defaultPrompts.de, defaultFeaturePrompts.de, defaultBoardPrompts.de)
const configState: WorkflowConfigState = { config, source: 'local' }

const feature: Feature = {
  id: 'anmeldung', path: '.scratch/anmeldung', title: 'Anmeldung', description: 'Wie sich Nutzer anmelden.', hasSpec: true,
  hasMap: false, hasIssues: true, sunset: false, sunsetReason: '', epic: '', specHash: 'spec'
}

function ticket(number: string, title: string, fields: Partial<Ticket>): Ticket {
  return {
    path: `.scratch/anmeldung/issues/${number}.md`, feature: feature.id, number, title, description: '', type: 'task',
    status: 'ready-for-agent', statusText: 'ready-for-agent', stage: '', blockedBy: [], criteria: [], references: [], sessions: [],
    archivedFrom: '', resolvedFrom: '', sunsetFrom: '', sections: [], comments: '', markdown: `# ${title}\n`, hash: `h${number}`, ...fields
  }
}

const snapshot: WorkflowSnapshot = {
  root: config.root,
  features: [feature],
  tickets: [
    ticket('01', 'Formular bauen', { status: 'ready-for-agent', criteria: [{ checked: true, label: 'Felder da' }, { checked: false, label: 'Prüfung' }] }),
    ticket('02', 'Sitzung halten', { status: 'needs-info', statusText: 'needs-info', blockedBy: ['01'] }),
    ticket('03', 'Fehler bei leerem Namen', { type: 'bug', status: 'needs-triage', statusText: 'needs-triage' }),
    ticket('04', 'Altes aufräumen', { status: 'resolved', statusText: 'resolved' })
  ],
  unreadable: []
}

const status: SetupStatus = { configured: true, hintDismissed: true, offered: true }

/** Führt `run` nach dem aktuellen Aufruf aus: Ereignisse kommen erst, wenn die Ansicht angemeldet ist. */
function later(run: () => void): void {
  setTimeout(run, 0)
}

export function createSampleTransport(view: WebView): FakeTransport {
  const fake = createFakeTransport({ host: { id: 'linux' }, language: 'de' })
  const { handlers, emit } = fake
  const answers: Record<string, unknown> = {
    'app.claude-status': { state: 'ok' },
    'app.recheck-claude': { state: 'ok' },
    'clipboard.write-text': { ok: true },
    'app.environment': view === 'start' ? null : environment,
    'app.language': 'de',
    'app.sidebar-width': null,
    'environments.recent': recent,
    'sessions.list': view === 'start' ? [] : sessions,
    'sessions.overviews': { [environment.path]: { count: sessions.length, status: 'needs-you' }, '/beispiel/werkstatt': { count: 0 } },
    'sessions.history': [{ kind: 'message', role: 'user', text: 'Prüfe die Anmeldung.' }],
    'new-session.form': { choices: { folder: '' } },
    'new-session.choices': { folder: '' },
    'new-session.folders': { folders: ['.scratch', 'docs', 'src'], truncated: false },
    'new-session.claude-defaults': {},
    'terminal.attach': true,
    'terminal.show-elsewhere': false,
    'preview.auto-save': false,
    'setup.status': status,
    'workflow.config': configState,
    'workflow.preferences': { openOnly: false, layout: 'board' },
    'workflow.pending-links': [],
    'workflow.templates': { repo: [], local: [], invalid: [] },
    'workflow.check-root': null,
    'workflow.existing': []
  }
  for (const [channel, answer] of Object.entries(answers)) handlers.set(channel, () => answer)

  handlers.set('explorer.show-folders', (folders) => {
    for (const path of folders as string[]) {
      const listing: ExplorerListing = { folder: path, entries: tree[path] ?? [] }
      later(() => emit('explorer.listing', listing))
    }
  })
  handlers.set('preview.show', (input) => {
    const { slot, path } = input as { slot: PreviewUpdate['slot']; path?: string }
    if (path === undefined) return
    const text = texts[path]
    const preview: PreviewUpdate['preview'] = text === undefined ? { kind: 'none' } : { kind: 'text', text, truncated: false, hash: path }
    later(() => emit('preview.update', { slot, path, preview }))
  })
  handlers.set('workflow.show', () => later(() => emit('workflow.snapshot', snapshot)))
  return fake
}
