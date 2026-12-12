/**
 * Feste Beispieldaten für `npm run dev:web` (technik/85): ein Transport ohne
 * Hauptprozess, der die Oberfläche in einem Browser zeigt. Er beantwortet nur,
 * was die Ansichten zum Zeigen brauchen: Startseite, Umgebungsansicht mit einigen
 * Sessions, Explorer mit einem kleinen Baum, ein Terminal ohne Ausgabe, Board
 * mit einigen Tickets. Bewusst nicht: Terminals mit Ausgabe, Wächter, Schreiben
 * von Tickets, mehrere Fenster. Alles andere bekommt `undefined`.
 */
import { contract } from '../../src/shared/contract'
import type { Environment, RecentEnvironment } from '../../src/shared/environment'
import type { ExplorerEntry, ExplorerListing, PreviewUpdate } from '../../src/shared/explorer'
import { messagesFor } from '../../src/shared/i18n'
import type { Session } from '../../src/shared/session'
import { settingDefaults } from '../../src/shared/settings'
import type { SetupStatus } from '../../src/shared/setup/model'
import { defaultConfig } from '../../src/shared/workflow/config'
import type { Feature, Ticket, WorkflowConfigState, WorkflowSnapshot } from '../../src/shared/workflow/model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from '../../src/shared/workflow/prompt'
import { createFakeTransport, type FakeTransport } from '../support/fake-transport'
import { entryPath } from '../../src/shared/brands'
import { sid } from '../fakes/session-id'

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
    id: sid('sitzung-1'),
    cwd: environment.path,
    lastActivity: Date.UTC(2026, 11, 8, 7, 30),
    archived: false,
    status: 'needs-you',
    location: 'background',
    origin: 'app',
    waitingFor: 'permission prompt',
    title: 'Anmeldung prüfen',
    model: 'claude-sonnet-5-5',
    lastMessage: 'Darf ich die Tests ausführen?',
    recentMessages: ['Prüfe die Anmeldung.', 'Darf ich die Tests ausführen?'],
    subagents: []
  },
  {
    id: sid('sitzung-2'),
    cwd: environment.path,
    lastActivity: Date.UTC(2026, 11, 8, 6, 0),
    archived: false,
    status: 'running',
    location: 'background',
    origin: 'app',
    title: 'Board aufräumen',
    model: 'claude-opus-5-5',
    lastMessage: 'Ich sortiere die Tickets.',
    recentMessages: ['Ich sortiere die Tickets.'],
    subagents: []
  },
  {
    id: sid('sitzung-3'),
    cwd: environment.path,
    lastActivity: Date.UTC(2026, 11, 7, 12, 0),
    archived: false,
    status: 'free',
    location: 'nowhere',
    origin: 'cli',
    title: 'Erstes Konzept',
    model: 'claude-sonnet-5-5',
    lastMessage: 'Fertig.',
    recentMessages: ['Fertig.'],
    subagents: []
  },
  {
    id: sid('sitzung-4'),
    cwd: environment.path,
    lastActivity: Date.UTC(2026, 11, 5, 12, 0) - hour,
    archived: false,
    status: 'ended',
    location: 'nowhere',
    origin: 'app',
    title: 'Alte Aufgabe',
    lastMessage: 'Erledigt.',
    recentMessages: ['Erledigt.'],
    subagents: []
  },
  // Weitere Sessions, damit der Session-Baum Gruppen zeigt: Feature, Ticket, Nachkommen, „Ohne Ticket“.
  ...[
    ['sitzung-5', 'running', 'Formular-Tests schreiben', 'sitzung-1'],
    ['sitzung-6', 'free', 'Sitzungsdauer klären', undefined],
    ['sitzung-7', 'running', 'Spezifikation Export lesen', undefined],
    ['sitzung-8', 'ended', 'Export-Format vergleichen', undefined],
    ['sitzung-9', 'free', 'Release-Notizen', undefined]
  ].map(([name, status, title, from], index): Session => ({
    id: sid(name!),
    cwd: environment.path,
    lastActivity: Date.UTC(2026, 11, 8, 5, 0) - index * hour,
    archived: false,
    status: status as Session['status'],
    location: status === 'ended' ? 'nowhere' : 'background',
    origin: 'app',
    title: title!,
    startedFrom: from ? sid(from) : undefined,
    lastMessage: '',
    recentMessages: [],
    subagents: []
  }))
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
  id: 'anmeldung',
  path: entryPath('.scratch/anmeldung'),
  title: 'Anmeldung',
  description: 'Wie sich Nutzer anmelden.',
  hasSpec: true,
  hasMap: false,
  hasIssues: true,
  sunset: false,
  sunsetReason: '',
  epic: '',
  sessions: [],
  specHash: 'spec'
}

const exportFeature: Feature = {
  ...feature,
  id: 'export',
  path: entryPath('.scratch/export'),
  title: 'Export',
  description: 'Daten als Datei.',
  sessions: [sid('sitzung-7'), sid('sitzung-8')],
  specHash: 'spec-export'
}

function ticket(number: string, title: string, fields: Partial<Ticket>): Ticket {
  return {
    path: entryPath(`.scratch/anmeldung/issues/${number}.md`),
    feature: feature.id,
    number,
    title,
    description: '',
    type: 'task',
    status: 'ready-for-agent',
    statusText: 'ready-for-agent',
    stage: '',
    blockedBy: [],
    criteria: [],
    references: [],
    sessions: [],
    archivedFrom: '',
    resolvedFrom: '',
    sunsetFrom: '',
    sections: [],
    comments: '',
    markdown: `# ${title}\n`,
    hash: `h${number}`,
    ...fields
  }
}

const snapshot: WorkflowSnapshot = {
  root: config.root,
  features: [feature, exportFeature],
  tickets: [
    ticket('01', 'Formular bauen', {
      status: 'ready-for-agent',
      sessions: [sid('sitzung-1')],
      criteria: [
        { checked: true, label: 'Felder da' },
        { checked: false, label: 'Prüfung' }
      ]
    }),
    ticket('02', 'Sitzung halten', {
      status: 'needs-info',
      statusText: 'needs-info',
      blockedBy: ['01'],
      sessions: [sid('sitzung-6')]
    }),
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
  const { answer, emit } = fake
  const {
    app,
    environments,
    sessions: sessionRoutes,
    newSession,
    terminal,
    explorer,
    preview,
    setup,
    settings,
    workflow,
    clipboard
  } = contract
  const same =
    <T>(value: T) =>
    () =>
      value
  /** Der Zähler der Stände, wie ihn der Hauptprozess mitgibt (technik/149). */
  let revision = 0
  answer(app.claudeStatus, same({ state: 'ok' }))
  answer(app.recheckClaude, same({ state: 'ok' }))
  answer(clipboard.writeText, same({ ok: true }))
  answer(app.environment, same(view === 'start' ? null : environment))
  answer(app.language, same('de'))
  answer(settings.all, settingDefaults)
  answer(environments.recent, same(recent))
  answer(contract.native.overview, () => ({ revision: 0, sessions: [] }))
  answer(sessionRoutes.list, () => ({ revision: ++revision, sessions: view === 'start' ? [] : sessions }))
  answer(
    sessionRoutes.overviews,
    same({ [environment.path]: { count: sessions.length, status: 'needs-you' }, '/beispiel/werkstatt': { count: 0 } })
  )
  answer(sessionRoutes.history, same([{ kind: 'message', role: 'user', text: 'Prüfe die Anmeldung.' }]))
  answer(newSession.form, same({ choices: { folder: '' } }))
  answer(newSession.choices, same({ folder: '' }))
  answer(newSession.folders, same({ folders: ['.scratch', 'docs', 'src'], truncated: false }))
  answer(newSession.claudeDefaults, same({}))
  answer(terminal.attach, same({ ok: true, attached: true }))
  answer(terminal.showElsewhere, same(false))
  answer(setup.status, same(status))
  answer(workflow.config, same(configState))
  answer(workflow.pendingLinks, same([]))
  answer(workflow.templates, same({ repo: [], local: [], invalid: [] }))
  answer(workflow.checkRoot, same(null))
  answer(workflow.existing, same({}))

  answer(explorer.showFolders, (folders) => {
    for (const path of folders) {
      const listing: ExplorerListing = { folder: path, revision: ++revision, entries: tree[path] ?? [] }
      later(() => emit(explorer.listing, listing))
    }
  })
  answer(preview.show, (input) => {
    const { slot, path } = input
    if (path === undefined) return
    const text = texts[path]
    const update: PreviewUpdate['preview'] =
      text === undefined ? { kind: 'none' } : { kind: 'text', text, truncated: false, hash: path }
    later(() => emit(preview.update, { slot, path, preview: update }))
  })
  answer(workflow.show, () => later(() => emit(workflow.snapshot, { ...snapshot, revision: ++revision })))
  return fake
}
