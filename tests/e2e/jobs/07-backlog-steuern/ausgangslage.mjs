// Ausgangslage für Job 07 „Backlog steuern“ (job.md): Nordlicht und dazu das Feature Alpha unter `.scratch/`
// mit drei Tickets im alten Format, frisch vor jeder Journey. Was eine Journey an Einstellungen, Konfiguration
// oder Dateien außerhalb von `.scratch/` ändert, stellt `afterEach` zurück.
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import {
  byRole,
  clickClosingWindow,
  e2eRoot,
  expect,
  find,
  inPage,
  keys,
  test,
  waitUntil
} from '../../support/harness.mjs'
import { registerAutopilotRun } from '../../support/autopilot-session.mjs'
import { host } from '../../support/driver.mjs'
import { environmentReady, project, sidebarTab, pick, withDialogs, switchToNewWindow } from '../../support/shared.mjs'
import { folderKey, gitPath } from '../../support/folders.mjs'
import { agentsFile, restoreAgents, runAgents, setSettings } from '../../support/start-state.mjs'

export { agentsFile }

/** Auch nach dem Zurücksetzen der Liste kennt das Profil frühere Starts. Jeder neue Auftrag
 * hat seine eigene Anbieterkennung. Genau diese muss am Ticket und im Verlauf stehen. */
export async function startedSession(attachId) {
  // Der Autopilot zeigt „In Arbeit“ schon während der Vorbereitung des Worktrees.
  let agents = []
  await expect
    .poll(async () => {
      const rows = await readFile(agentsFile, 'utf8')
        .then(JSON.parse)
        .catch(() => [])
      agents = rows.filter((agent) => agent.id === attachId)
      return agents.length
    })
    .toBeGreaterThan(0)
  expect(agents).toHaveLength(1)
  expect(agents[0].sessionId).toBeTruthy()
  return agents[0].sessionId
}

export const scratch = join(project, '.scratch')
/** Die geteilte Workflow-Konfiguration des Ordners. */
const minimapDir = join(project, '.minimap')
/** Der Basisordner, den Use Case 7 einstellt. */
export const featuresDir = join(project, 'docs', 'features')
/** Die lokale Workflow-Konfiguration im Profil. */
export const localConfig = join(e2eRoot, 'profile', 'workflow.json')
export const ticket = (name) => join(scratch, 'alpha', 'issues', name)
export const readTicket = (name) => readFile(ticket(name), 'utf8')
/** Die Einstellungen der App auf der Platte. */
export const readSettings = async () =>
  JSON.parse(await readFile(join(await host.paths.userData(), 'settings.json'), 'utf8'))

/** Was die Journeys an Einstellungen ändern; `afterEach` setzt sie zurück. */
const settingKeys = [
  'workflowOpenOnly',
  'workflowLayout',
  'workflowTicketSession',
  'workflowBugSession',
  'sidebarTabs',
  'projectMapView',
  'requirementsImport'
]
export const ticketTwo =
  '# 02: Zwei\n\n**What to build:** Baut auf Eins auf.\n\n**Blocked by:** 01\n\n' +
  '**Status:** ready-for-agent — mit Kommentar\n\n## Abnahmekriterien\n\n- [ ] a\n- [ ] b\n\n## Comments\n'

async function seedAlpha() {
  await rm(scratch, { recursive: true, force: true })
  await rm(minimapDir, { recursive: true, force: true })
  await mkdir(join(scratch, 'alpha', 'issues'), { recursive: true })
  // Die Beschreibung eines Features steht nur im Frontmatter; die Tickets ohne Frontmatter, wie im Repo.
  await writeFile(join(scratch, 'alpha', 'spec.md'), '---\ndescription: "Erstes Feature."\n---\n# Alpha\n')
  await writeFile(
    ticket('01-eins.md'),
    '# 01: Eins\n\n**What to build:** Grundlage.\n\n**Status:** resolved\n\n- [x] fertig\n'
  )
  await writeFile(ticket('02-zwei.md'), ticketTwo)
  await writeFile(ticket('03-drei.md'), '# 03: Drei\n\n**Blocked by:** 09\n\n**Status:** needs-info\n')
}

/**
 * Der erste Auftrag einer Session aus dem Board, in `.minimap/workflow.json`. Mit „langsamer Start“ gelingt
 * `claude --bg` ohne Terminal und Rückfrage (tests/fakes/platform.ts); vor `openProject()` aufrufen.
 */
export async function startsWithoutQuestion() {
  await mkdir(minimapDir, { recursive: true })
  await writeFile(join(minimapDir, 'workflow.json'), JSON.stringify({ version: 1, prompt: 'langsamer Start' }))
}

/** Hängt die Hooks des Jobs an den umgebenden `describe`. */
export function useStartState() {
  let settingsBefore
  test.beforeEach(async () => {
    await seedAlpha()
    // Die Einstellungen gelten für alle Fenster; ein Fall davor kann Liste oder „Nur offene“ gewählt haben.
    settingsBefore = await inPage(() => window.minimap.settings.all())
    // Der Bereich der Seitenleiste gilt je Ordner und bleibt im Profil: jede Journey beginnt bei der Vorgabe.
    await setSettings({ workflowOpenOnly: false, workflowLayout: 'board', sidebarTabs: {}, projectMapView: {} })
  })
  test.afterEach(async () => {
    await setSettings(Object.fromEntries(settingKeys.map((key) => [key, settingsBefore[key]])))
    await rm(featuresDir, { recursive: true, force: true })
    await rm(localConfig, { force: true })
  })
  test.afterAll(async () => {
    await rm(scratch, { recursive: true, force: true })
    await rm(minimapDir, { recursive: true, force: true })
  })
}

const main = () => byRole('main', 'Hauptbereich')
/** Die Übersicht Feature Backlog im Hauptbereich; in der Seitenleiste heißt der Bereich ebenso. */
export const backlog = () => byRole('region', 'Feature Backlog', main())
/** Der Bereich Feature Backlog der Seitenleiste mit der Liste der Features (app-rahmen/70). */
const sidebarFeatures = () => byRole('region', 'Feature Backlog', byRole('complementary', 'Seitenleiste'))
/** Die Zeile eines Features in der Seitenleiste; ihr Name nennt dahinter die Zahl der Tickets. */
export const sidebarFeature = (title) => byRole('listitem', new RegExp(`^${title}, `), sidebarFeatures())
/** Aus einem Board zurück: der Name in der Kopfzeile des Bereichs (app-rahmen/66). */
export const backToBacklog = () => byRole('button', 'Zurück zu Feature Backlog', sidebarFeatures())
/** Der Name in der Kopfzeile, ob er „Zurück zu …“ heißt oder die stehende Übersicht nennt. */
const backlogLink = () => byRole('button', /Feature Backlog$/, sidebarFeatures())
/** Die Zeile eines Features im Feature Backlog. */
export const featureRow = (title) => find(`button*=${title}`, backlog())
/** Das Board eines Features, benannt nach seinem Titel. */
export const board = (title = 'Alpha') => byRole('region', title)
/** Eine Spalte des Boards, benannt nach ihrer Überschrift. */
export const column = (title, feature = 'Alpha') => byRole('region', title, board(feature))
/** Die Karte eines Tickets, über den Knopf mit seinem Titel. */
export const cardTitle = (title, feature = 'Alpha') => byRole('button', title, board(feature))
export const details = () => byRole('complementary', 'Ticket-Details')
/** Kopf der Session im Vollbild: der Chip ihres Tickets. */
export const ticketChip = (number, feature = 'Alpha') =>
  byRole('button', `Ticket #${number} aus ${feature} im Board öffnen`)

/** Das Feature Backlog über den Bereich im Ribbon; er zeigt die Übersicht im Hauptbereich. */
export async function openBacklog() {
  await sidebarTab('features').click()
  // Ist der Bereich schon gewählt, zeigt erst der Name in seiner Kopfzeile die Übersicht.
  await expect(backlogLink()).toBeVisible()
  if ((await backlogLink().getAttribute('aria-current')) !== 'page') await backlogLink().click()
  await expect(backlog()).toBeVisible()
}

/** Feature Backlog, dann das Board des Features. */
export async function openBoard(title = 'Alpha') {
  await openBacklog()
  await featureRow(title).click()
  await expect(board(title)).toBeVisible()
}

/** Ob die Datei so ist, wie `check` es will; liest nach, bis `expect` aufgibt, und nennt dann ihren Inhalt. */
export async function fileMatches(path, check) {
  let text = ''
  await expect
    .poll(async () => {
      text = await readFile(path, 'utf8').catch(() => '')
      return check(text)
    })
    .toBe(true)
    .catch((error) => {
      throw new Error(`${path} ist nicht wie erwartet:\n${JSON.stringify(text)}`, { cause: error })
    })
}

/** Das nachgebaute `claude --bg` im Terminal fragt nach dem Vertrauen (tests/e2e/fixtures/fake-claude-bg.cjs). */
export async function answerTrust(key) {
  await waitUntil(
    async () =>
      // ohne Namen: Das Terminal des Starts hat keinen zugänglichen Namen; der Text steht nur in den Zeilen von xterm.
      (await inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes(
        'Vertraust du diesem Ordner?'
      ),
    { timeoutMsg: 'Das nachgebaute claude fragt nicht nach dem Vertrauen.' }
  )
  await keys(key)
}

/** Temporäre Dateien, die neben den Tickets liegen blieben. */
export const leftovers = async () =>
  (await readdir(dirname(ticket('02-zwei.md')))).filter((name) => name.endsWith('.tmp'))

/** Antworten von git für den Autopilot (`git-antworten.json` im Testprofil, tests/fakes/platform.ts). */
const answersFile = join(e2eRoot, 'git-antworten.json')
/** Woran Minimap den Git-Ordner zu diesen Antworten erkennt. */
const gitHead = join(project, 'HEAD')
/** Neben dem Ordner legt Minimap die Worktrees an; der des Tickets #02 heißt `alpha-02`. */
const worktreesDir = join(e2eRoot, `${projectName}.worktrees`)
export const autopilotWorktree = join(worktreesDir, 'alpha-02')
/** Die vorbereitete Session für den Lauf über der Zeitgrenze. */
export const autopilotSession = '00000000-0000-4000-8000-000000000030'
/** Wie Git Ordner nennt: unter Windows mit `/`. */
const head = 'd'.repeat(40)

/** Ein Repo auf `main` ohne Worktrees; #02 ist nicht committet, darum kopiert Minimap es in den neuen Worktree. */
const freshRepo = (root = project) => [
  { args: ['--version'], stdout: 'git version 2.48.1\n' },
  { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: root, stdout: `${head}\n` },
  { args: ['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd: root, stdout: 'main\n' },
  { args: ['for-each-ref', '--format=%(refname)', 'refs/heads'], cwd: root, stdout: 'refs/heads/main\n' },
  {
    args: [
      'for-each-ref',
      '--format=%(HEAD)%00%(refname)%00%(upstream:remotename)%00%(upstream:remoteref)',
      'refs/heads'
    ],
    cwd: root,
    stdout: '*\0refs/heads/main\0\0\n'
  },
  {
    args: ['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain'],
    cwd: root,
    stdout: `worktree ${gitPath(root)}\nHEAD ${head}\nbranch refs/heads/main\n\n`
  },
  {
    args: ['-c', 'core.longpaths=true', 'worktree', 'add', '--no-track', '--lock', '-b', '*', '--', '*', 'main'],
    cwd: root,
    stdout: '',
    addsWorktree: true
  },
  {
    args: ['--no-optional-locks', '--no-replace-objects', 'status', '--porcelain=v2', '--branch', '-z'],
    stdout: `# branch.oid ${head}\0# branch.head main\0? .scratch/alpha/issues/02-zwei.md\0`
  },
  { args: ['rev-list', '--count', '*', '--'], cwd: root, stdout: '0\n' }
]

/** Die App-Daten des Autopilots: Schalter je Ordner und Verlauf der Läufe. */
const autopilotFiles = async () => {
  const userData = await host.paths.userData()
  return { config: join(userData, 'autopilot.json'), runs: join(userData, 'autopilot-runs.json') }
}
/** Der Schlüssel des Ordners Nordlicht in den App-Daten (`folderKey`). */
const projectKey = async () => folderKey(await realpath(project))

/** Der gespeicherte Schalter des Autopilots für Nordlicht. */
export async function autopilotSavedOn() {
  const text = await readFile((await autopilotFiles()).config, 'utf8').catch(() => '{}')
  return JSON.parse(text)[await projectKey()]?.config?.on
}

/**
 * Schaltet den Autopilot für Nordlicht ein, wie ein früherer „Einschalten“; vor `openProject()` aufrufen. `memory`: was
 * sein Wächter sich gemerkt hat, etwa das Limit des Kontos.
 */
export async function autopilotOn(memory) {
  const config = {
    trigger: 'ready',
    scope: { kind: 'all' },
    on: true,
    concurrency: 1,
    templates: { 'auto-ticket': 'autopilot-ersatz' }
  }
  await writeFile((await autopilotFiles()).config, JSON.stringify({ [await projectKey()]: { config, memory } }))
}

/** Die Läufe des Autopilots für Nordlicht, wie der Verlauf sie hält. */
export async function autopilotRuns(root = project) {
  const text = await readFile((await autopilotFiles()).runs, 'utf8').catch(() => '{}')
  return JSON.parse(text)[folderKey(await realpath(root))] ?? []
}

/**
 * Ein Lauf für #02, der seit drei Stunden arbeitet, also über der Zeitgrenze von 120 Minuten (laufgrenzen/05): der
 * Worktree `alpha-02` mit der Kopie in „In Umsetzung“, die Session im Hintergrund und der offene Eintrag im Verlauf.
 * Nach den Hooks von `useAutopilot`, vor `restartAndOpenProject()` aufrufen.
 */
export async function autopilotRunOverLimit() {
  const start = Date.now() - 3 * 60 * 60_000
  const issues = join(autopilotWorktree, '.scratch', 'alpha', 'issues')
  await mkdir(issues, { recursive: true })
  await writeFile(
    join(issues, '02-zwei.md'),
    `---\nstage: build\nsessions:\n  - ${autopilotSession}\n---\n${ticketTwo}`
  )
  const worktree = await realpath(autopilotWorktree)
  const entry = `worktree ${gitPath(worktree)}\nHEAD ${'e'.repeat(40)}\nbranch refs/heads/minimap/alpha-02\nlocked\n\n`
  const answers = freshRepo().map((one) =>
    one.args.includes('list') ? { ...one, stdout: `${one.stdout}${entry}` } : one
  )
  await writeFile(answersFile, JSON.stringify(answers))
  await runAgents({
    sessionId: autopilotSession,
    id: 'demo0030',
    name: '#02 Zwei',
    kind: 'background',
    status: 'busy',
    cwd: worktree,
    startedAt: start
  })
  const run = {
    ticket: '.scratch/alpha/issues/02-zwei.md',
    sessionId: autopilotSession,
    worktree,
    start,
    result: 'running',
    // Seine Uhr läuft seit dem Start; ohne sie bliebe ihm nach der ersten Lesung die halbe Grenze.
    clock: { worked: 0, at: start, working: true }
  }
  const { runs } = await autopilotFiles()
  const root = await realpath(project)
  await writeFile(runs, JSON.stringify({ [await projectKey()]: [run] }))
  return () => registerAutopilotRun(runs, root, run, 'demo0030')
}

/**
 * Hooks für die Journeys des Autopilots, nach `useStartState()`: git antwortet, und die Vorlage des Einstiegs
 * `auto-ticket` lässt das Ersatzteil von `claude --bg` sofort starten. `startPage` (aus `nordlicht()`) schließt
 * vorher das Fenster der Umgebung: Beide Journeys starten dieselbe Session im selben Worktree, und erst mit dem
 * Fenster endet die Reservierung der Arbeitskopie. `afterEach` schaltet den Autopilot aus, sonst holte er im
 * selben Hauptprozess in der nächsten Journey wieder #02.
 */
export function useAutopilot(startPage) {
  test.beforeEach(async () => {
    await startPage()
    // Der Wächter holt nur Tickets markierter Features (always-on-agents/20): Alpha trägt `autopilot: true`.
    await writeFile(
      join(scratch, 'alpha', 'spec.md'),
      '---\ndescription: "Erstes Feature."\nautopilot: true\n---\n# Alpha\n'
    )
    await writeFile(answersFile, JSON.stringify(freshRepo()))
    // Ob git jeden Worktree nennt, steht im Git-Ordner (worktree-management/36): Ohne ihn finge der Autopilot nichts an.
    // Der Ordner gilt hier selbst als Git-Ordner, wie bei einem Bare-Repository. Ein `.git` je Fall gäbe Nordlicht eine
    // andere Projektidentität: Nach dem Neustart fände der Autopilot dann seinen Inkrementplan nicht.
    await writeFile(gitHead, 'ref: refs/heads/main\n')
    await mkdir(join(minimapDir, 'templates'), { recursive: true })
    await writeFile(
      join(minimapDir, 'templates', 'autopilot-ersatz.md'),
      '---\nname: "Autopilot-Ersatz"\nentries:\n  - auto-ticket\ndefault:\n  - auto-ticket\n---\n\nAutopilot-Ersatz für {{datei}}\n'
    )
  })
  test.afterEach(async () => {
    await inPage(async () => {
      const config = await window.minimap.autopilot.config()
      await window.minimap.autopilot.saveConfig({ ...config, on: false })
    }).catch(() => {})
    const { config, runs } = await autopilotFiles()
    await rm(config, { force: true })
    await rm(runs, { force: true })
    await restoreAgents()
    await rm(answersFile, { force: true })
    await rm(gitHead, { force: true })
    // Ein Terminal, das eben noch im Worktree lief, hält den Ordner unter Windows kurz fest.
    await rm(worktreesDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  })
}

const packageData = async () => join(await host.paths.userData(), 'extension-data', 'pull-requests', 'data.json')

/** Nordlicht bleibt ohne Git. Eine andere Projektidentität darf seinen Stand nie umhängen. */
export function usePackageRepo(startPage) {
  let directory
  let target
  test.beforeEach(async () => {
    await startPage()
    directory = await realpath(await mkdtemp(join(e2eRoot, 'paket-')))
    target = join(directory, 'Lieferprojekt')
    await mkdir(join(target, '.git'), { recursive: true })
    // Wie echtes Git: Ohne HEAD gälte der Ordner für die Inbox dauerhaft als gesperrt.
    await writeFile(join(target, '.git', 'HEAD'), 'ref: refs/heads/main\n')
    await cp(scratch, join(target, '.scratch'), { recursive: true })
    await writeFile(
      answersFile,
      JSON.stringify(freshRepo(target).map((one) => (one.addsWorktree ? { ...one, linkedCheckout: true } : one)))
    )
  })
  test.afterEach(async () => {
    await rm(answersFile, { force: true })
    if (target) await inPage((path) => window.minimap.environments.forget(path), target)
    if (directory) await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
    await rm(await packageData(), { force: true })
  })
  return {
    async open() {
      const known = await startPage()
      await withDialogs(async ({ choose }) => {
        await pick(choose, target)
        await clickClosingWindow(byRole('button', /^Ordner öffnen/))
        await switchToNewWindow([known], environmentReady)
      })
    },
    draft: () => packageDraft(target + '.worktrees'),
    runs: () => autopilotRuns(target)
  }
}
/** Der erzeugte Draft liegt im einzigen Paket-Worktree und benennt dessen Branch. */
async function packageDraft(folder) {
  const names = (await readdir(folder)).filter((name) => name.startsWith('package-lieferung-'))
  expect(names).toHaveLength(1)
  if (!names[0]) throw new Error('Der Paket-Worktree fehlt.')
  const checkout = join(folder, names[0])
  const dir = join(checkout, '.minimap', 'pull-requests')
  const files = await readdir(dir)
  expect(files).toHaveLength(1)
  if (!files[0]) throw new Error('Der lokale PR fehlt.')
  for (const ticketName of ['02-zwei.md', '03-drei.md']) {
    const copied = await readFile(join(checkout, '.scratch', 'alpha', 'issues', ticketName), 'utf8')
    expect(copied).toBe(await readTicket(ticketName))
  }
  const text = await readFile(join(dir, files[0]), 'utf8')
  expect(text).toContain('branch: minimap/' + names[0])
  return text
}

export async function markedPackageTickets() {
  const raw = await readFile(await packageData(), 'utf8').catch(() => '{}')
  return Object.values(JSON.parse(raw))
    .flatMap((projectState) => Object.values(projectState.selections ?? {}))
    .flatMap((selection) => selection.paths)
    .sort()
}
