import { sampleProviders } from './sample-providers'
import { PROMPT_CATALOGUE } from '../../src/shared/prompts/catalogue'
import { promptTextViews } from '../../src/shared/prompts/prompt-file'
import { samplePlugins } from './plugin-samples'
import { fakeStreams } from '../support/fake-streams'
import { reviewVersion } from '../../src/renderer/src/preview/review-anchor'
import { toLf } from '../../src/shared/text-shape'
import { sampleHandoff } from './sample-handoff'
import { sampleCosts } from './sample-costs'
/**
 * Feste Beispieldaten für `npm run dev:web` (testing/16): ein Transport ohne
 * Hauptprozess, der die Oberfläche in einem Browser zeigt. Er beantwortet nur,
 * was die Ansichten zum Zeigen brauchen: Startseite, Umgebungsansicht mit einigen
 * Sessions, Explorer mit einem kleinen Baum, ein Terminal ohne Ausgabe, Board
 * mit einigen Tickets. Bewusst nicht: Terminals mit Ausgabe, Wächter, Schreiben
 * von Tickets, mehrere Fenster. Alles andere bekommt `undefined`.
 */
import chart from '../../fixtures/markdown/chart.svg?raw'
import formulas from '../../fixtures/markdown/formulas.md?raw'
import { sampleReviews } from './sample-reviews'
import section from '../../fixtures/markdown/section.md?raw'
import spec from '../../fixtures/markdown/spec.md?raw'
import invalidDiagram from '../../fixtures/markdown/invalid-diagram.md?raw'
import glossary from '../../GLOSSARY.md?raw'
import readme from '../../fixtures/markdown/README.md?raw'
import typography from '../../fixtures/markdown/typography.md?raw'
import technical from '../../fixtures/markdown/technical.md?raw'
import edges from '../../fixtures/markdown/edges.md?raw'
import { staticSvg } from '../../src/shared/diagram-file'
import { projectGraph } from '../../src/shared/project-graph'
import { contract } from '../../src/shared/contract'
import type { Environment, RecentEnvironment } from '../../src/shared/environment'
import type { HostInfo } from '../../src/shared/host'
import type { ExplorerEntry, ExplorerListing, PreviewUpdate } from '../../src/shared/explorer'
import { messagesFor } from '../../src/shared/i18n'
import type { Session } from '../../src/shared/session'
import { sampleFolder, sampleSettings } from './sample-settings'
import { sampleProjectStatus } from './sample-mcp-project'
import type { SetupStatus } from '../../src/shared/setup/model'
import { defaultConfig } from '../../src/shared/workflow/config'
import type { Feature, Ticket, WorkflowConfigState, WorkflowSnapshot } from '../../src/shared/workflow/model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from '../../src/shared/workflow/prompt'
import { createFakeTransport } from '../support/fake-transport'
import { entryPath } from '../../src/shared/brands'
import { sid } from '../fakes/session-id'

/** Welche Ansicht das Fenster zeigt: die Umgebung oder die Startseite ohne Umgebung. */
export type WebView = 'environment' | 'start'

const environment: Environment = { name: 'Nordlicht', path: sampleFolder }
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

const row = (cell: string) => '|' + (cell + '|').repeat(24)
const sample = [
  typography,
  edges,
  technical,
  readme,
  [row('Station'), row('---'), row('Nordufer')].join('\n'),
  '~~~\n' + 'ordner/'.repeat(90) + '\n~~~'
].join('\n\n')

const folder = (name: string): ExplorerEntry => ({ name, kind: 'folder' })
const file = (name: string): ExplorerEntry => ({ name, kind: 'file' })
const tree: Record<string, ExplorerEntry[]> = {
  '': [folder('.scratch'), folder('docs'), folder('src'), file('README.md')],
  '.scratch': [folder('anmeldung')],
  '.scratch/anmeldung': [folder('issues'), file('spec.md')],
  '.scratch/anmeldung/issues': [file('01-formular.md'), file('02-sitzung.md'), file('03-fehler.md')],
  docs: [
    file('aufbau.md'),
    file('GLOSSARY.md'),
    file('spec.md'),
    file('Pegelbuch.md'),
    file('Formeln.md'),
    file('Diagramme.md'),
    file('Bildfolge.md'),
    file('chart.svg'),
    file('Messregeln.md'),
    file('Fehler.md'),
    file('1000-Zeilen.md'),
    file('leseprobe.md'),
    file('Übersicht-der-Messwerte-und-Betriebsbedingungen-an-der-Flussstation-im-Dezember.md'),
    file('Detailed-overview-of-the-measurements-and-operating-conditions-at-the-river-station-in-December.md')
  ],
  src: [file('index.ts')]
}
const texts: Record<string, string> = {
  'README.md': '# Nordlicht\n\nBeispielprojekt für den Browser-Modus.\n',
  'docs/leseprobe.md': sample,
  'docs/GLOSSARY.md': glossary,
  'docs/spec.md':
    '# Messreihe\n\n[Zur Auswertung](#auswertung)\n\n' + section.repeat(8) + '\n## Auswertung\n\n' + section.repeat(6),
  'docs/Pegelbuch.md': readme,
  'docs/Formeln.md': formulas,
  'docs/Diagramme.md':
    '~~~mermaid\nflowchart LR\n' +
    Array.from({ length: 24 }, (_, n) => 'A' + n).join(' --> ') +
    '\nclick A2 "https://example.invalid"\n~~~',
  'docs/Bildfolge.md':
    '# Bildfolge\n\n![Pegel 1](chart.svg "Wasserstand am Steg")\n\n![Gesperrt](https://example.invalid/gesperrt.png)\n\n![Pegel 2](chart.svg "Wasserstand am Ufer")',
  'docs/Messregeln.md': spec,
  'docs/Fehler.md': invalidDiagram,
  'docs/1000-Zeilen.md': section.replaceAll('\r\n', '\n').repeat(100),
  'docs/Übersicht-der-Messwerte-und-Betriebsbedingungen-an-der-Flussstation-im-Dezember.md': sample,
  'docs/Detailed-overview-of-the-measurements-and-operating-conditions-at-the-river-station-in-December.md': sample,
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
  specHash: 'spec',
  autopilot: false,
  fastlane: false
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

function sampleMarkdown(mib: number): string {
  const title = '# Lastprobe\n\n'
  const line = 'An der Bruecke liegt der Pegel zwischen 20 und 35 cm. '
  const paragraph = line.repeat(10).slice(0, 510) + '\n\n'
  return title + paragraph.repeat(mib * 2048).slice(title.length)
}

/** `host`: das System, für das die Oberfläche zeichnet; die Clickdummy-Werkbank wählt es (user-interface/17). */
export function createSampleTransport(view: WebView, language: 'de' | 'en' = 'de', host: HostInfo = { id: 'linux' }) {
  const fake = createFakeTransport({ host, language })
  // Der Kern abonniert jeden Namen des Katalogs (architecture/123).
  fake.answer(contract.events.subscribe, () => ({ refused: [] }))
  // Wie im leeren App-Profil gibt es beim Start keine aktiven oder ausstehenden Zugriffe.
  fake.answer(contract.workContexts.list, () => ({ value: [] }))
  fake.answer(contract.agentAccess.list, () => ({ grants: [], requests: [] }))
  fake.answer(contract.agentAccess.preGrants, () => [])
  fake.answer(contract.grantJournal.page, () => ({
    ok: true,
    value: { entries: [], more: false, unreadable: 0, newer: false, pending: 0 }
  }))
  fake.answer(contract.clientTokens.list, () => [])
  sampleProviders(fake, environment.path)
  // Die Beispieldaten der Kern-Erweiterungen, je eine Datei unter `plugins/` (erweiterungen/05).
  samplePlugins(fake)
  // Die Prompttexte ohne Abweichungen, für den Dokument-Prüfprompt (cli-aufrufe/22).
  fake.answer(contract.prompts.texts, () => ({ language, texts: promptTextViews(PROMPT_CATALOGUE, {}) }))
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
  /** Der Zähler der Stände, wie ihn der Hauptprozess mitgibt (architecture/82). */
  let revision = 0
  answer(app.claudeStatus, same({ state: 'ok' }))
  const requirement = () => ({
    installation: { state: 'ready' as const, file: '/usr/bin/git', version: '2.48.1' },
    repository: view === 'start' ? ('unchecked' as const) : ('ready' as const)
  })
  answer(contract.gitActions.requirement, requirement)
  answer(app.recheckClaude, same({ state: 'ok' }))
  const okProviders = {
    state: 'ok' as const,
    providers: [
      { id: 'claude' as const, state: 'ready' as const },
      { id: 'gemini' as const, state: 'ready' as const }
    ],
    anyReady: true
  }
  answer(app.providersStatus, same(okProviders))
  answer(app.recheckProviders, same(okProviders))
  answer(clipboard.writeImage, (bytes) => ({ ok: bytes.length > 8 && bytes[0] === 137 && bytes[1] === 80 }))
  answer(clipboard.writeText, same({ ok: true }))
  answer(app.environment, same(view === 'start' ? null : environment))
  answer(app.trayAvailable, same(true))
  // Browser-Vorschau und Clickdummy laufen ohne installierte App und ohne Update-Feed.
  answer(contract.updates.state, same({ status: 'off' }))
  answer(contract.updates.check, same({ status: 'off' }))
  // Ohne Hauptprozess hat keine Erweiterung laufende Arbeit: Abschalten geht ohne Rückfrage (erweiterungen/08).
  let pluginSwitches = sampleSettings().pluginSwitches
  answer(app.switchPlugin, ({ id, action }) => {
    pluginSwitches = { ...pluginSwitches, [id]: action === 'disable' ? 'off' : 'on' }
    emit(settings.changed, { key: 'pluginSwitches', value: pluginSwitches })
    return true
  })
  answer(app.pluginLifecycle, same([]))
  answer(app.pluginFailures, same([]))
  // Die Gruppe „Erweiterungen“ der Einstellungen: keine Nutzer-Erweiterungen, kein abgesicherter Start.
  answer(contract.userExtensions.list, same([]))
  answer(contract.userExtensions.mode, same({ safeMode: false, announce: false }))
  answer(app.language, same(language))
  answer(settings.all, () => ({ ...sampleSettings(), pluginSwitches }))
  answer(settings.standing, () => ({ unreadable: [], secrets: { moved: true } }))
  answer(environments.recent, same(recent))
  answer(contract.accounts.list, same([]))
  answer(contract.providers.quotaIds, same([]))
  // Keine Sandbox zieht um (sandbox-projekt/09).
  answer(contract.sandbox.moving, same([]))
  answer(contract.native.overview, () => ({ revision: 0, sessions: [] }))
  // Der MCP-Endpunkt ab Werk aus, ohne Clients (mcp-server/07); der Clickdummy mcp-server/einstellungen ersetzt das.
  const idle = { mounted: false, tools: [], callCount: 0, calls: [] }
  answer(contract.mcpEndpoint.state, same({ state: 'off' }))
  answer(contract.mcpEndpoint.monitor, same({ clients: [], servers: { extensions: idle, inbox: idle, minimap: idle } }))
  answer(contract.mcpEndpoint.token, same({ token: `mm_${'S'.repeat(43)}` }))
  answer(contract.mcpEndpoint.startupHint, same(null))
  // Die Einrichtung im Projekt (mcp-server/08): `.mcp.json` fehlt, Einrichten legt sie an (Diff ohne Hauptprozess).
  answer(contract.mcpProject.status, same(sampleProjectStatus()))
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
  const streams = fakeStreams(fake)
  streams.stream('git.watch-requirement', requirement)
  answer(contract.projectMap.plans, () => ({ plans: [] }))
  streams.stream('board.watch-map', ({ days }) =>
    projectGraph({
      board: snapshot,
      config,
      sessions,
      ideas: [],
      worktrees: [],
      runs: [],
      now: Date.now(),
      days,
      forkOf: () => undefined,
      unassigned: messagesFor(language).costs.groups.noTicket
    })
  )
  streams.stream('board.watch-config', same(configState))
  sampleCosts(fake, { board: snapshot, sessions, config })
  answer(workflow.pendingLinks, same([]))
  streams.stream('board.watch-templates', same({ repo: [], local: [], invalid: [] }))
  answer(workflow.checkRoot, same(null))
  answer(workflow.closedForAgents, same(null))
  answer(workflow.existing, same({}))

  answer(app.missingFiles, (paths) => paths.filter((path) => !Object.hasOwn(texts, path)))
  answer(explorer.linkTarget, (path) => (Object.hasOwn(texts, path) ? { path, kind: 'file' as const } : null))
  answer(explorer.showFolders, (folders) => {
    for (const path of folders) {
      const listing: ExplorerListing = { folder: path, revision: ++revision, entries: tree[path] ?? [] }
      later(() => emit(explorer.listing, listing))
    }
  })
  const saveReview = sampleReviews(fake)
  const simulation =
    new URLSearchParams(location.search).get('simulateReview') === '1'
      ? sampleHandoff(fake, saveReview, (session) =>
          emit(sessionRoutes.changed, { revision: ++revision, sessions: [session, ...sessions] })
        )
      : undefined
  answer(preview.readMarkdownDraft, () => ({ draft: null }))
  answer(preview.writeMarkdownDraft, ({ draft }) => ({ revision: draft ? 'web' : null }))
  answer(preview.exportDiagram, (request) => {
    const valid = request.format === 'svg' ? staticSvg(request.parts) : request.data[0] === 137
    return valid ? { path: 'docs/' + request.name + '.' + request.format } : { reason: 'invalid' as const }
  })
  answer(preview.documentImage, (path) =>
    path === 'docs/chart.svg'
      ? { mimeType: 'image/svg+xml', data: new TextEncoder().encode(chart) }
      : { reason: 'missing' as const }
  )
  answer(preview.show, (input) => {
    const { slot, path } = input
    const simulated = simulation?.previewFor(slot, path)
    if (path === undefined) return
    if (simulated) return later(() => emit(preview.update, { slot, path, preview: simulated }))
    if (path === 'docs/chart.svg') {
      later(() =>
        emit(preview.update, {
          slot,
          path,
          preview: { kind: 'image', url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(chart) }
        })
      )
      return
    }
    // Die optionale Messreihe simuliert nur im Browser den vollständigen Text im Editor.
    // Es gibt hier weder einen Dateipfad auf dem Rechner noch einen schreibenden Hauptprozess.
    const size = new URLSearchParams(location.search).get('markdownSize')
    const text =
      path === 'docs/aufbau.md' && (size === '1' || size === '2' || size === '5')
        ? sampleMarkdown(Number(size))
        : texts[path]
    const update: PreviewUpdate['preview'] =
      text === undefined ? { kind: 'none' } : { kind: 'text', text, truncated: false, hash: path }
    later(() => emit(preview.update, { slot, path, preview: update }))
  })
  streams.stream('board.watch', same(snapshot))
  if (simulation)
    answer(preview.reviewCurrent, async ({ path, version }) => {
      const source = texts[path]
      return source !== undefined && (await reviewVersion(toLf(source))) === version
    })
  return { ...fake, nativeReviewSent: simulation?.nativeReviewSent }
}
