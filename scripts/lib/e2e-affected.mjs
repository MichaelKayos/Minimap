// Welche Spec-Dateien der ersten Stufe eine Änderung berührt (`node tests/e2e/run.mjs --affected`).
// Die Zuordnung ist bewusst grob und lieber zu weit: Was sie nicht kennt, fährt die ganze Stufe.
import { impactSpecs } from './e2e-impact.mjs'
import { KERN, SPEC_FOLDERS, SPEC_SUFFIX } from './e2e-plan.mjs'
import { secondsFor } from './e2e-timings.mjs'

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
/** Der eingebaute Browser (Prüfseiten, Links aus der Ausgabe, fremde Inhalte) und die Studio-Ansicht darin. */
const BROWSER = [
  `${J02}beendete-nachlesen`,
  `${J03}links-aus-der-ausgabe`,
  `${J04}fremde-inhalte`,
  'jobs/07-backlog-steuern/studio-vergleich',
  'jobs/11-eine-shell-nutzen/ausgabe-der-shell-nutzen',
  'jobs/17-'
]
/**
 * Studio (Job 17): Der Browser bindet Studio-Teile ein (`StudioView`, `browser/tabs.ts`), die Leiste zeigt
 * den Bereich (`leiste-anpassen`). `src/shared/studio/` bleibt bei der ganzen Stufe: Der Hauptprozess
 * nutzt es auch für Browser und Sessions.
 */
const STUDIO = [...BROWSER, 'jobs/16-minimap-einstellen/leiste-anpassen']
// Die Stores von Studio, Browser und Autopilot laden beim Öffnen jeder Umgebung (gemessen in testarchitektur/71):
// Sie bleiben bei der ganzen Stufe.
const AUTOPILOT = ['jobs/07-', 'jobs/09-agenten-koordinieren/autopilot']
/** Remote Control: Handyseite, Server und was der Rechner vom Handy annimmt. Nur Job 18 schaltet sie ein. */
const REMOTE = ['jobs/18-']
/** Die Leiste der Änderungen dient auch der geführten Prüfung im Backlog und den Bereichen im Rahmen. */
const GIT_BAR = [J06, 'jobs/07-', J13]

/**
 * Bereiche der Oberfläche → Anfänge der Spec-Pfade relativ zu tests/e2e/ (Job-Ordner, Use Cases,
 * Eigenschaften), abgelesen an Namen und Kopfkommentaren der Specs. Der längste passende Pfad gilt.
 * Was unter `src/` hier fehlt (Hauptprozess außer Studio, `shared`, Preload, Stores und Composables ohne
 * eigenen Bereich, Stile, `ui`, `util`, `app`, `errors`, Dialoge), wirkt quer durch die App und fährt die
 * ganze Stufe.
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
  [`${RENDERER}stores/sandbox`, [`${J01}sandbox-anlegen`, `${J01}sandbox-aufraeumen`, `${J01}sandbox-loeschen`]],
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
  [`${COMPONENTS}settings/`, SETTINGS],
  [`${RENDERER}settings/`, SETTINGS],
  [`${RENDERER}stores/settings-page`, SETTINGS],
  [`${RENDERER}stores/provider-settings`, [...SETTINGS, J03]],
  [`${RENDERER}composables/use-settings-`, SETTINGS],
  [`${RENDERER}composables/use-save-soon`, SETTINGS],
  [`${RENDERER}frame/`, FRAME],
  [`${COMPONENTS}frame/`, FRAME],
  [`${RENDERER}stores/layout-memory`, FRAME],
  [`${RENDERER}stores/view-history`, FRAME],
  [`${RENDERER}stores/workspace`, [`${J06}ansichten-speichern`]],
  ['src/main/studio/', STUDIO],
  ['src/main/studio-assistants/', STUDIO],
  [`${RENDERER}studio/`, STUDIO],
  [`${COMPONENTS}studio/`, STUDIO],
  // Die Assistenten des Studios (erweiterungen/31): Interviews, Personas, Ideen und Recherche.
  [`${RENDERER}studio-assistants/`, STUDIO],
  [`${COMPONENTS}studio-assistants/`, STUDIO],
  [`${RENDERER}stores/studio-assistants/`, STUDIO],
  [`${RENDERER}plugins/studio-assistants/`, STUDIO],
  [`${RENDERER}composables/use-studio-`, STUDIO],
  [`${RENDERER}browser/`, BROWSER],
  [`${COMPONENTS}browser/`, BROWSER],
  [`${RENDERER}phone/`, REMOTE],
  [`${COMPONENTS}sessions/Remote`, REMOTE],
  ['src/main/remote-control/', REMOTE],
  ['src/main/adapters/remote-control/', REMOTE],
  [`${RENDERER}git-bar/`, GIT_BAR],
  [`${RENDERER}autopilot/`, AUTOPILOT],
  [`${COMPONENTS}autopilot/`, AUTOPILOT],
  [`${COMPONENTS}dialogs/Autopilot`, AUTOPILOT],
  // Kein Fall prüft die Auslastung; sie hängt in den Seiten des Hauptbereichs.
  [`${RENDERER}system-monitor/`, PAGES],
  [`${COMPONENTS}system-monitor/`, PAGES],
  [`${RENDERER}composables/use-system-monitor`, PAGES]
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
 * - mit `impact` (gemessen, tests/e2e/impact.json) bringt eine Datei unter `src/` mit Eintrag die gemessenen
 *   Specs samt denen ihres Bereichs; eine Datei, die jede Spec trägt (`global`), fährt die ganze Stufe;
 * - `WHOLE_STAGE`, `src/` ohne Bereich und Eintrag und jeder sonst unbekannte Pfad fahren die ganze Stufe (`all`);
 * - nur `UNRELATED` und Markdown außerhalb von `src/`: der Kern (`core`).
 * @param {readonly string[]} changed
 * @param {readonly string[]} specs Pfade relativ zu tests/e2e/ (`stageSpecs` in e2e-plan.mjs)
 * @param {import('./e2e-impact.mjs').Impact} [impact]
 * @returns {{ scope: 'all', path: string } | { scope: 'core' } | { scope: 'files', files: string[] }}
 */
export function affectedSpecs(changed, specs, impact) {
  const files = new Set()
  for (const path of changed.map((entry) => entry.replace(/\\/g, '/'))) {
    const hit = specsOf(path, specs, impact)
    if (hit === 'all') return { scope: 'all', path }
    for (const file of hit) files.add(file)
  }
  if (!files.size) return { scope: 'core' }
  return { scope: 'files', files: specs.filter((spec) => files.has(spec)) }
}

/**
 * @param {string} path
 * @param {readonly string[]} specs
 * @param {import('./e2e-impact.mjs').Impact | undefined} impact
 * @returns {'all' | readonly string[]}
 */
function specsOf(path, specs, impact) {
  const spec = ownSpec(path)
  if (spec !== undefined) return specs.includes(spec) ? [spec] : []
  const job = jobFolder(path)
  if (job !== undefined) return specs.filter((name) => name.startsWith(job))
  if (WHOLE_STAGE.some((prefix) => path.startsWith(prefix))) return 'all'
  return sourceSpecs(path, specs, impact)
}

/**
 * Die Spec-Dateien zu einer Quelle: gemessen (`impact`) und nach Tabelle, sonst alle oder keine.
 * @param {string} path
 * @param {readonly string[]} specs
 * @param {import('./e2e-impact.mjs').Impact | undefined} impact
 * @returns {'all' | readonly string[]}
 */
function sourceSpecs(path, specs, impact) {
  const table = tableSpecs(path, specs)
  const measured = measuredSpecs(path, specs, impact)
  if (measured.kind === 'all') return 'all'
  if (measured.kind === 'files') return [...measured.files, ...(table ?? [])]
  if (table) return table
  return unrelated(path) ? [] : 'all'
}

/** Die Spec-Dateien des Bereichs nach Tabelle, ohne Bereich `undefined`. @param {string} path @param {readonly string[]} specs */
function tableSpecs(path, specs) {
  const area = areaOf(path)
  return area ? specs.filter((name) => area.some((prefix) => name.startsWith(prefix))) : undefined
}

/**
 * @param {string} path
 * @param {readonly string[]} specs
 * @param {import('./e2e-impact.mjs').Impact | undefined} impact
 * @returns {ReturnType<typeof impactSpecs>}
 */
function measuredSpecs(path, specs, impact) {
  return impact && path.startsWith('src/') ? impactSpecs(impact, path, specs) : { kind: 'none' }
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

/** So viele Teile hat die erste Stufe im Entwurf höchstens (testarchitektur/99); ein bereiter Pull Request nimmt drei. */
export const CI_PARTS = 2
/** Gemessene Sekunden, ab denen ein weiterer Teil dazukommt: Der Kern (etwa 140 s) passt in einen. */
export const CI_PART_SECONDS = 160

/**
 * Die Auswahl eines Entwurfs-Pull-Requests für die Linux-E2E (testarchitektur/65): die Spec-Dateien der ersten Stufe, die der
 * Diff berührt, sonst der Kern, und so viele Teile, wie ihre gemessene Zeit braucht. Nie mehr Teile als Dateien: Kein
 * Teil startet leer. `files` ist leer, wenn die ganze Stufe läuft.
 * @param {readonly string[]} changed geänderte Pfade relativ zum Repository
 * @param {readonly string[]} specs Pfade relativ zu tests/e2e/ (`stageSpecs`)
 * @param {Readonly<Record<string, number>>} timings Sekunden je Datei (tests/e2e/timings.json)
 * @param {import('./e2e-impact.mjs').Impact} [impact] gemessene Zuordnung (tests/e2e/impact.json, testarchitektur/71)
 * @returns {{ scope: 'all' | 'core' | 'files', reason?: string, files: string[], parts: number }}
 */
export function ciSelection(changed, specs, timings, impact) {
  const selection = affectedSpecs(changed, specs, impact)
  if (selection.scope === 'all') return { scope: 'all', reason: selection.path, files: [], parts: CI_PARTS }
  const files =
    selection.scope === 'core' ? specs.filter((spec) => KERN.some((name) => spec.startsWith(name))) : selection.files
  const seconds = (secondsFor(files, timings) ?? []).reduce((sum, value) => sum + value, 0)
  const parts = Math.max(1, Math.min(CI_PARTS, files.length, Math.ceil(seconds / CI_PART_SECONDS)))
  return { scope: selection.scope, files, parts }
}

/**
 * Die Ausgabe für GITHUB_OUTPUT: `dateien` (durch Komma getrennt, leer für die ganze Stufe, als `--files` an
 * run.mjs) und `teile` (JSON-Liste der Teile für die Matrix).
 * @param {{ files: readonly string[], parts: number }} selection
 */
export function ciSelectionOutput({ files, parts }) {
  const numbers = Array.from({ length: parts }, (_, index) => index + 1)
  return `dateien=${files.join(',')}\nteile=${JSON.stringify(numbers)}\n`
}

/**
 * Die Zeile für das Protokoll: welche Dateien in wie vielen Teilen laufen.
 * @param {{ scope: 'all' | 'core' | 'files', reason?: string, files: readonly string[], parts: number }} selection
 */
export function ciSelectionLine({ scope, reason, files, parts }) {
  if (scope === 'all') return `Betroffen: die ganze erste Stufe (${reason}), in ${parts} Teilen.`
  const what = scope === 'core' ? 'keine Spec-Datei, es läuft der Kern' : `${files.length} Dateien`
  return `Betroffen: ${what}, in ${parts} ${parts === 1 ? 'Teil' : 'Teilen'}: ${files.join(', ')}`
}
