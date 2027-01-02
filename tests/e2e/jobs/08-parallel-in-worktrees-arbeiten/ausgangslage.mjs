// Ausgangslage für Job 08 „Parallel in Worktrees arbeiten“ (job.md): Nordlicht und dazu Antworten von git
// (`git-antworten.json` im Testprofil, tests/fakes/platform.ts). Ohne die Datei fehlt git. Worktrees liegen
// neben dem Ordner unter `Nordlicht.worktrees/`. `afterEach` räumt Antworten, Worktrees, `.git`, `.scratch`,
// `.minimap` und `agents.json` wieder weg.
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import {
  Key,
  byRole,
  e2eRoot,
  expect,
  holdKey,
  inPage,
  keys,
  page,
  releaseKey,
  test,
  waitUntil
} from '../../support/harness.mjs'
import { goTo, project, ribbonArea } from '../../support/shared.mjs'
import { folderKey, gitPath } from '../../support/folders.mjs'
import {
  agentsFile,
  restoreAgents,
  trustedStartFolder,
  runInBackground as runSessions
} from '../../support/start-state.mjs'

const answersFile = join(e2eRoot, 'git-antworten.json')
export const worktreesDir = join(e2eRoot, `${projectName}.worktrees`)
const minimapDir = join(project, '.minimap')
const scratch = join(project, '.scratch')
export const gitDir = join(project, '.git')

export { gitPath } from '../../support/folders.mjs'
const head = (letter) => letter.repeat(40)
const version = { args: ['--version'], stdout: 'git version 2.48.1\n' }
const listArgs = ['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain']
export const statusArgs = ['--no-optional-locks', '--no-replace-objects', 'status', '--porcelain=v2', '--branch', '-z']
const mainEntry = (commit = head('d')) => `worktree ${gitPath(project)}\nHEAD ${commit}\nbranch refs/heads/main\n\n`

/** git legt die Antworten für den nächsten Aufruf hin; das Ersatzteil liest sie bei jedem Aufruf neu. */
export const answerGit = (answers) => writeFile(answersFile, JSON.stringify(answers))

/** Ein Repo auf `main` ohne Worktrees; `worktree add` legt den Ordner an und nennt ihn danach in der Liste. */
export const freshRepo = () => [
  version,
  { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: project, stdout: `${head('d')}\n` },
  { args: ['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd: project, stdout: 'main\n' },
  { args: ['for-each-ref', '--format=%(refname)', 'refs/heads'], cwd: project, stdout: 'refs/heads/main\n' },
  { args: listArgs, cwd: project, stdout: mainEntry() },
  {
    args: ['-c', 'core.longpaths=true', 'worktree', 'add', '--no-track', '--lock', '-b', '*', '--', '*', 'main'],
    cwd: project,
    stdout: '',
    addsWorktree: true
  },
  { args: statusArgs, stdout: `# branch.oid ${head('d')}\0# branch.head main\0` },
  { args: ['rev-list', '--count', '*', '--'], cwd: project, stdout: '0\n' }
]

/** Ein Repo auf `main` ohne Worktrees, etwa nachdem einer aufgeräumt ist. */
export const repoWithoutWorktrees = () => [
  version,
  { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: project, stdout: `${head('d')}\n` },
  { args: listArgs, cwd: project, stdout: mainEntry() }
]

/**
 * Ein Repo mit dem Worktree `name` auf `branch`, `ahead` Commits voraus und von Minimap gesperrt, wie
 * Minimap ihn anlegt. `mainHead`: der Commit, auf dem der Hauptordner steht.
 */
export function repoWithWorktree({ name, branch, ahead = 2, locked = true, mainHead = head('d') }) {
  const path = join(worktreesDir, name)
  return [
    version,
    { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: project, stdout: `${mainHead}\n` },
    {
      args: listArgs,
      cwd: project,
      stdout:
        mainEntry(mainHead) +
        `worktree ${gitPath(path)}\nHEAD ${head('b')}\nbranch refs/heads/${branch}\n${locked ? 'locked added with --lock\n' : ''}\n`
    },
    { args: statusArgs, cwd: gitPath(path), stdout: `# branch.oid ${head('b')}\0# branch.head ${branch}\0` },
    { args: ['rev-list', '--count', `main..${branch}`, '--'], cwd: project, stdout: `${ahead}\n` }
  ]
}

/** Ob es den Ordner auf der Platte gibt. */
export const folderExists = (path) =>
  stat(path).then(
    (info) => info.isDirectory(),
    () => false
  )

export async function put(path, text) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, text)
}

const sameFolder = (a, b) => folderKey(a) === folderKey(b)

/**
 * Der Startordner der Session, die das Ersatzteil von `claude --bg` mit dieser Kennung in `agents.json`
 * schrieb (tests/fakes/platform.ts, tests/e2e/fixtures/fake-claude-bg.cjs); `undefined`, solange es sie nicht gibt.
 */
async function startFolderOf(attachId) {
  if (attachId === undefined) return trustedStartFolder()
  const agents = JSON.parse(await readFile(agentsFile, 'utf8'))
  return agents.find(({ id }) => id === attachId)?.cwd
}

/**
 * Wartet, bis die Session im richtigen Ordner gestartet ist.
 * @param {string | ((cwd: string) => boolean)} folder Erwarteter Ordner oder Prüfung des erzeugten Namens.
 * @param {string} [attachId] Ohne Kennung zählt der im Terminal bestätigte Start.
 */
export async function startedIn(folder, attachId) {
  await expect
    .poll(async () => {
      const cwd = await startFolderOf(attachId)
      return cwd !== undefined && (typeof folder === 'function' ? folder(cwd) : sameFolder(cwd, folder))
    })
    .toBe(true)
}

/** Hängt die Hooks des Jobs an den umgebenden `describe`. */
export function useStartState() {
  test.afterEach(async () => {
    await restoreAgents()
    await rm(answersFile, { force: true })
    await rm(gitDir, { recursive: true, force: true })
    await rm(scratch, { recursive: true, force: true })
    await rm(minimapDir, { recursive: true, force: true })
    // Ein Terminal, das eben noch im Worktree lief, hält den Ordner unter Windows kurz fest.
    await rm(worktreesDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  })

  /** Eine Session, die in `folder` im Hintergrund läuft; vor `openProject()` aufrufen. Ohne Transkript nennt sie ihr Name. */
  async function runInBackground({ id, name, folder }) {
    await mkdir(folder, { recursive: true })
    await runSessions({ sessionId: '00000000-0000-4000-8000-000000000023', attachId: id, name, cwd: folder })
  }

  return { runInBackground }
}

/** Die Befehle der Vorbereitung, eingecheckt im Hauptordner; das Ersatzteil von git gibt sie dem neuen Worktree mit. */
export const checkInSetup = (command) =>
  put(join(minimapDir, 'worktree.json'), JSON.stringify({ setup: { windows: [command], posix: [command] } }))

export const sidebarPanel = () => byRole('region', 'Worktrees', byRole('complementary', 'Seitenleiste'))

/**
 * Die Gruppe „Worktrees“ unter Arbeitsstände (M15, D46, Ticket 74), über den früheren Weg
 * „Gehe zu › Worktrees“: Er wählt Arbeitsstände und klappt die Gruppe auf. Eine Journey davor
 * kann einen anderen Bereich gewählt haben; einen eigenen Eintrag im Ribbon gibt es nicht mehr.
 */
export async function showWorktrees() {
  await goTo('worktrees')
  await expect(ribbonArea('workContexts')).toHaveAttribute('aria-current', 'true')
  await expect(ribbonArea('worktrees')).toHaveCount(0)
  await expect(sidebarPanel()).toBeVisible()
  await expect(byRole('button', 'Worktrees', sidebarPanel())).toHaveAttribute('aria-expanded', 'true')
}

/** Der Eintrag eines Worktrees im Bereich; sein Name beginnt mit dem des Worktrees, dann der Zustand. */
export const worktreeEntry = (name, state = '') => byRole('treeitem', new RegExp(`^${name}, ${state}`), sidebarPanel())

export const main = () => byRole('main', 'Hauptbereich')
/** Die Kachel einer Session: der Artikel mit ihrem Knopf „Session öffnen: …“. */
export const tileOf = (title) =>
  main()
    .getByRole('article')
    .filter({ has: page().getByRole('button', { name: `Session öffnen: ${title}`, exact: true }) })
/** Die Kachel, die einen neuen Worktree `session-xxxx` nennt. */
export const tileInNewWorktree = () =>
  main()
    .getByRole('article')
    .filter({ hasText: /Worktree\s*session-[0-9a-f]{4}/ })
export const newSessionDialog = () => byRole('dialog', 'Neue Session')
export const buildSteps = () => byRole('list', 'Aufbau der Session')

/** Alt+Klick auf „Neue Session“ öffnet den Dialog wie „Mit Optionen“. */
export async function openNewSessionDialog() {
  await holdKey(Key.Alt)
  try {
    // Der Name trägt die gemerkte Wahl des Schnellstarts, wenn sie vom Standard abweicht.
    await byRole('button', /^Neue Session/, main()).click()
  } finally {
    await releaseKey(Key.Alt)
  }
  await expect(newSessionDialog()).toBeVisible()
}

/** Das nachgebaute `claude --bg` im Terminal fragt nach dem Vertrauen (tests/e2e/fixtures/fake-claude-bg.cjs). */
export async function answerTrust() {
  await waitUntil(
    async () =>
      // ohne Namen: Das Terminal des Starts hat keinen zugänglichen Namen; der Text steht nur in den Zeilen von xterm.
      (await inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes(
        'Vertraust du diesem Ordner?'
      ),
    { timeoutMsg: 'Das nachgebaute claude fragt nicht nach dem Vertrauen.' }
  )
  await keys('j')
}
