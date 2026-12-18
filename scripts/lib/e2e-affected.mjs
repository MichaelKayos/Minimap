// Welche Spec-Dateien der ersten Stufe eine Änderung berührt (`node tests/e2e/run.mjs --affected`).
// Die Zuordnung ist bewusst grob und lieber zu weit: Was sie nicht kennt, fährt die ganze Stufe.
import { SPEC_FOLDERS, SPEC_SUFFIX } from './e2e-plan.mjs'

const RENDERER = 'src/renderer/src/'
const COMPONENTS = `${RENDERER}components/`

const J01 = 'jobs/01-projekt-aufnehmen/'
const J02 = 'jobs/02-sehen-wo-ich-gebraucht-werde/'
const J03 = 'jobs/03-mit-einer-session-arbeiten/'
const J04 = 'jobs/04-projektdateien-lesen-und-aendern/'
const J06 = 'jobs/06-nebeneinander-arbeiten/'
const J10 = 'jobs/10-etwas-finden/'
const J13 = 'jobs/13-aenderungen-nachvollziehen/'

const INBOX = ['jobs/09-', `${J10}text-finden`]
const CANVAS = [`${J04}canvas`]
const PREVIEW = [J04, `${J06}datei-neben`, `${J03}links`]
const EXPLORER = [J04, 'jobs/05-', `${J10}datei-nach-namen`]
const SEARCH = [J10]
const SESSIONS = [
  J02,
  J03,
  `${J06}session-daneben`,
  'jobs/08-',
  'jobs/12-',
  'eigenschaften/raster',
  'eigenschaften/weniger-bewegung'
]
const WORKTREES = ['jobs/08-']
const SETUP = [`${J01}projekt-einrichten`]
const START = [J01, 'eigenschaften/erstes-fenster']
const TERMINAL = [J03, 'jobs/05-', 'jobs/11-', 'eigenschaften/raster', 'eigenschaften/shell', 'eigenschaften/terminal']
const WORKFLOW = ['jobs/07-', 'jobs/08-parallel-in-worktrees-arbeiten/tickets', 'eigenschaften/workflow-board']
const FRAME = [J06]
const GIT = [J13]
const WORKFLOWS = ['jobs/14-']
const KEY_OVERVIEW = ['jobs/15-']
/** Ribbon und Seitenleiste allgemein (app-rahmen/65–71): die Wege zu den Bereichen. */
const SIDEBAR = [J02, J06]
/** Sessions-Filter, Kopfzeile, ohne Gruppierung, Seite Sessions (app-rahmen/66, 72–74). */
const SESSION_PAGE = [J02]
/** Die Seiten im Hauptbereich: Sessions, Feature Backlog, Inbox, Workflows, Einstellungen. */
const PAGES = [J02, J06, 'jobs/07-', 'jobs/09-', 'jobs/14-', 'jobs/16-']
const SETTINGS = ['jobs/16-']

/**
 * Bereiche der Oberfläche → Anfänge der Spec-Pfade relativ zu tests/e2e/ (Job-Ordner, Use Cases,
 * Eigenschaften), abgelesen an Namen und Kopfkommentaren der Specs. Der längste passende Pfad gilt.
 * Was unter `src/` hier fehlt (Hauptprozess, `shared`, Stores und Composables ohne eigenen Bereich,
 * Stile, `ui`, Dialoge), wirkt quer durch die App und fährt die ganze Stufe.
 * @type {readonly (readonly [string, readonly string[]])[]}
 */
export const AREAS = [
  [`${RENDERER}workflows/`, WORKFLOWS],
  [`${COMPONENTS}workflows/`, WORKFLOWS],
  [`${RENDERER}stores/workflows`, WORKFLOWS],
  [`${RENDERER}stores/workflow-runs`, WORKFLOWS],
  [`${RENDERER}stores/workflow-assistant`, WORKFLOWS],
  [`${RENDERER}composables/use-workflow-`, WORKFLOWS],
  [`${RENDERER}stores/git-branch`, [J13, 'jobs/08-parallel-in-worktrees-arbeiten/worktree-im-blick']],
  [`${RENDERER}stores/git-checkout`, [J13, 'jobs/08-parallel-in-worktrees-arbeiten/worktree-im-blick']],
  [`${COMPONENTS}git-bar/`, GIT],
  [`${RENDERER}stores/git-`, GIT],
  [`${RENDERER}composables/use-git-bar`, GIT],
  [`${COMPONENTS}frame/EnvironmentStatusBar`, [J06, J13]],
  [`${RENDERER}agent-inbox/`, INBOX],
  [`${COMPONENTS}agent-inbox/`, INBOX],
  [`${RENDERER}stores/inbox`, INBOX],
  [`${RENDERER}composables/use-inbox`, INBOX],
  [`${RENDERER}canvas/`, CANVAS],
  [`${COMPONENTS}canvas/`, CANVAS],
  [`${RENDERER}composables/use-canvas`, CANVAS],
  [`${RENDERER}preview/`, PREVIEW],
  [`${COMPONENTS}preview/`, PREVIEW],
  [`${RENDERER}explorer/`, EXPLORER],
  [`${COMPONENTS}explorer/`, EXPLORER],
  [`${RENDERER}stores/explorer`, EXPLORER],
  [`${RENDERER}search/`, SEARCH],
  [`${COMPONENTS}search/`, SEARCH],
  [`${RENDERER}sessions/`, SESSIONS],
  [`${COMPONENTS}sessions/`, SESSIONS],
  [`${RENDERER}stores/session`, SESSIONS],
  [`${RENDERER}composables/use-session`, SESSIONS],
  [`${RENDERER}sessions/worktree`, WORKTREES],
  [`${COMPONENTS}sessions/Worktree`, WORKTREES],
  [`${RENDERER}stores/worktree`, WORKTREES],
  [`${COMPONENTS}worktrees/`, WORKTREES],
  [`${RENDERER}plugins/worktrees`, WORKTREES],
  [`${RENDERER}setup/`, SETUP],
  [`${COMPONENTS}setup/`, SETUP],
  [`${RENDERER}stores/setup`, SETUP],
  [`${RENDERER}start/`, START],
  [`${COMPONENTS}start/`, START],
  [`${RENDERER}terminal/`, TERMINAL],
  [`${COMPONENTS}terminal/`, TERMINAL],
  [`${RENDERER}stores/terminals`, TERMINAL],
  [`${RENDERER}stores/shells`, TERMINAL],
  [`${RENDERER}composables/use-terminal`, TERMINAL],
  [`${RENDERER}composables/use-xterm`, TERMINAL],
  [`${RENDERER}workflow/`, WORKFLOW],
  [`${COMPONENTS}workflow/`, WORKFLOW],
  [`${RENDERER}stores/workflow`, WORKFLOW],
  [`${COMPONENTS}dialogs/KeyOverview`, KEY_OVERVIEW],
  [`${RENDERER}menus/key-overview`, KEY_OVERVIEW],
  [`${RENDERER}terminal/terminal-keys`, [...TERMINAL, ...KEY_OVERVIEW]],
  [`${COMPONENTS}frame/AppRibbon`, SIDEBAR],
  [`${COMPONENTS}frame/RibbonButton`, SIDEBAR],
  [`${RENDERER}frame/ribbon`, SIDEBAR],
  [`${RENDERER}composables/use-ribbon-`, SIDEBAR],
  [`${COMPONENTS}frame/SidePanel`, SIDEBAR],
  [`${COMPONENTS}frame/Sidebar`, SIDEBAR],
  [`${RENDERER}frame/sidebar-`, SIDEBAR],
  [`${RENDERER}composables/use-sidebar-`, SIDEBAR],
  [`${RENDERER}stores/sidebar`, SIDEBAR],
  [`${COMPONENTS}frame/SidebarHeading`, SESSION_PAGE],
  [`${RENDERER}frame/sidebar-heading`, SESSION_PAGE],
  [`${COMPONENTS}frame/SidebarFeatureList`, ['jobs/07-']],
  [`${COMPONENTS}agent-inbox/SidebarInboxList`, ['jobs/09-']],
  [`${RENDERER}sessions/session-filter`, SESSION_PAGE],
  [`${COMPONENTS}sessions/SessionFilter`, SESSION_PAGE],
  [`${COMPONENTS}sessions/OverviewFilterRow`, SESSION_PAGE],
  [`${RENDERER}stores/session-filters`, SESSION_PAGE],
  [`${RENDERER}sessions/session-flat-list`, SESSION_PAGE],
  [`${COMPONENTS}sessions/GroupingSelect`, SESSION_PAGE],
  [`${COMPONENTS}frame/MainPages`, PAGES],
  [`${RENDERER}frame/pages`, PAGES],
  [`${COMPONENTS}frame/SettingsPage`, SETTINGS],
  [`${COMPONENTS}settings/`, SETTINGS],
  [`${RENDERER}settings/`, SETTINGS],
  [`${RENDERER}stores/settings-page`, SETTINGS],
  [`${RENDERER}stores/provider-settings`, [...SETTINGS, J03]],
  [`${RENDERER}composables/use-settings-`, SETTINGS],
  [`${RENDERER}frame/`, FRAME],
  [`${COMPONENTS}frame/`, FRAME],
  [`${RENDERER}stores/layout-memory`, FRAME],
  [`${RENDERER}stores/view-history`, FRAME],
  [`${RENDERER}stores/workspace`, [`${J06}ansichten-speichern`]]
]

/** Was die ganze erste Stufe trägt: Harness, Fixtures, nachgebaute Plattform und Build der Tests. */
const WHOLE_STAGE = [
  'tests/e2e/support/',
  'tests/e2e/fixtures/',
  'tests/e2e/build/',
  'tests/e2e/playwright.config.mjs',
  'tests/fake-claude/',
  'tests/fakes/',
  'package.json',
  'package-lock.json'
]

/**
 * Was die erste Stufe nicht berührt: Dokumente, Tickets, andere Tests und ihre Konfiguration,
 * die übrigen Stufen, Werkzeuge für Entwicklung, Messung, Paket und Qualität.
 */
const UNRELATED = [
  'docs/',
  '.scratch/',
  '.claude/',
  '.github/',
  'tests/unit/',
  'tests/lint/',
  'tests/pty/',
  'tests/web/',
  'tests/e2e/real/',
  'tests/e2e/sprache/',
  'tests/e2e/messen/',
  'scripts/dev/',
  'scripts/measure/',
  'scripts/package/',
  'scripts/quality/',
  'scripts/claude-statusline/',
  'eslint.config.',
  'eslint-suppressions.json',
  'vitest.',
  'stryker.config.mjs'
]

const E2E = 'tests/e2e/'
const JOBS = `${E2E}jobs/`

/**
 * Die Spec-Dateien zu den geänderten Pfaden (relativ zum Repository, `/` oder `\`):
 * - eine geänderte Spec-Datei läuft immer selbst mit, eine gelöschte nicht;
 * - eine andere Datei im Ordner eines Jobs (`ausgangslage.mjs`) bringt dessen Journeys, nicht `job.md`;
 * - ein Bereich aus `AREAS` bringt seine Specs;
 * - `WHOLE_STAGE`, `src/` ohne Bereich und jeder sonst unbekannte Pfad fahren die ganze Stufe (`all`);
 * - nur `UNRELATED` und Markdown außerhalb von `src/`: der Kern (`core`).
 * @param {readonly string[]} changed
 * @param {readonly string[]} specs Pfade relativ zu tests/e2e/ (`stageSpecs` in e2e-plan.mjs)
 * @returns {{ scope: 'all', path: string } | { scope: 'core' } | { scope: 'files', files: string[] }}
 */
export function affectedSpecs(changed, specs) {
  const files = new Set()
  for (const path of changed.map((entry) => entry.replace(/\\/g, '/'))) {
    const hit = specsOf(path, specs)
    if (hit === 'all') return { scope: 'all', path }
    for (const file of hit) files.add(file)
  }
  if (!files.size) return { scope: 'core' }
  return { scope: 'files', files: specs.filter((spec) => files.has(spec)) }
}

/**
 * @param {string} path
 * @param {readonly string[]} specs
 * @returns {'all' | readonly string[]}
 */
function specsOf(path, specs) {
  const spec = ownSpec(path)
  if (spec !== undefined) return specs.includes(spec) ? [spec] : []
  const job = jobFolder(path)
  if (job !== undefined) return specs.filter((name) => name.startsWith(job))
  if (WHOLE_STAGE.some((prefix) => path.startsWith(prefix))) return 'all'
  const area = areaOf(path)
  if (area) return specs.filter((name) => area.some((prefix) => name.startsWith(prefix)))
  return unrelated(path) ? [] : 'all'
}

/**
 * Der Pfad einer Spec-Datei der ersten Stufe relativ zu tests/e2e/ (`jobs/…`, `eigenschaften/…`), sonst `undefined`.
 * @param {string} path
 */
function ownSpec(path) {
  if (!path.startsWith(E2E) || !path.endsWith(SPEC_SUFFIX)) return undefined
  const rest = path.slice(E2E.length)
  return SPEC_FOLDERS.some((folder) => rest.startsWith(`${folder}/`)) ? rest : undefined
}

/**
 * Der Ordner eines Jobs relativ zu tests/e2e/ (`jobs/07-backlog-steuern/`) für eine Datei darin, die
 * keine Spec und kein Markdown ist; sonst `undefined`.
 * @param {string} path
 */
function jobFolder(path) {
  if (!path.startsWith(JOBS) || path.endsWith('.md')) return undefined
  const [folder, file] = path.slice(JOBS.length).split('/')
  return folder && file ? `jobs/${folder}/` : undefined
}

/**
 * Die Anfänge der Spec-Namen zum längsten passenden Bereich.
 * @param {string} path
 */
function areaOf(path) {
  const matching = AREAS.filter(([prefix]) => path.startsWith(prefix))
  return matching.sort(([a], [b]) => b.length - a.length)[0]?.[1]
}

/** @param {string} path */
function unrelated(path) {
  return UNRELATED.some((prefix) => path.startsWith(prefix)) || (path.endsWith('.md') && !path.startsWith('src/'))
}
