// Sessions in Worktrees (worktree-management/08): Mit aufgezeichneten Antworten von git
// (`git-antworten.json`, tests/fakes/platform.ts) gehört eine Session in einem Worktree
// neben dem Ordner zur Umgebung; die Kachel zeigt seinen Namen, die Kopfzeile Zustand und Branch.
// Die Regeln prüfen tests/unit/shared/git/worktrees.test.ts und tests/unit/main/git/, dass sie ohne Git
// draußen bleibt tests/unit/main/sessions/sessions.test.ts; hier nur der Weg durch Hauptprozess, Vertrag
// und Oberfläche. Dazu der Reiter „Worktrees“ der Seitenleiste (worktree-management/09): von dort
// in die Ansicht des Worktrees und in seine Session.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import { expect, find, test, e2eRoot } from '../support/harness.mjs'
import { project } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Sessions in Worktrees', () => {
    const root = e2eRoot
    const agentsFile = join(root, 'agents.json')
    const answersFile = join(root, 'git-antworten.json')
    const worktree = join(root, `${projectName}.worktrees`, 'karte-12')
    const branch = 'minimap/board/12-karte'
    const title = 'Karte im Worktree bauen'
    /** Wie Git Ordner nennt: unter Windows mit `/`. */
    const gitPath = (path) => path.replaceAll('\\', '/')
    const tileOf = (name) => find(`//article[.//h2[normalize-space(.)="${name}"]]`)
    let agents

    /** Aufgezeichnete Antworten wie von git 2.48.1: der Ordner als Hauptordner, ein Worktree mit zwei Commits voraus. */
    const answers = () => [
      { args: ['--version'], stdout: 'git version 2.48.1\n' },
      { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: project, stdout: `${'d'.repeat(40)}\n` },
      {
        args: ['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain'],
        cwd: project,
        stdout:
          `worktree ${gitPath(project)}\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n` +
          `worktree ${gitPath(worktree)}\nHEAD ${'b'.repeat(40)}\nbranch refs/heads/${branch}\nlocked added with --lock\n\n`
      },
      {
        args: ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'],
        cwd: gitPath(worktree),
        stdout: `# branch.oid ${'b'.repeat(40)}\0# branch.head ${branch}\0`
      },
      { args: ['rev-list', '--count', `main..${branch}`, '--'], cwd: project, stdout: '2\n' }
    ]

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    test.beforeEach(async () => {
      await mkdir(worktree, { recursive: true })
      // Eine Session im Worktree, die im Hintergrund läuft; ohne Transkript nennt sie ihr Name.
      const agent = {
        sessionId: '00000000-0000-4000-8000-000000000023',
        id: 'worktree23',
        name: title,
        kind: 'background',
        status: 'idle',
        cwd: worktree,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
    })

    test.afterEach(async () => {
      await writeFile(agentsFile, agents)
      await rm(answersFile, { force: true })
      await rm(join(root, `${projectName}.worktrees`), { recursive: true, force: true })
    })

    test('zeigt den Worktree auf der Kachel und Zustand und Branch in der Kopfzeile', async () => {
      await writeFile(answersFile, JSON.stringify(answers()))
      await openProject()
      const tile = tileOf(title)
      await expect(tile).toBeVisible()
      await expect(find('.facts .worktree-name', tile)).toHaveText('karte-12')
      // Der Name steht direkt nach dem Status, die Fußzeile bleibt ohne Worktree.
      await expect(find('.facts .status-word + .worktree', tile)).toBeVisible()
      await expect(find('.tile-meta', tile)).not.toHaveText(/karte-12/)

      await find('button.open-session', tile).click()
      const bar = find('header.bar')
      await expect(find('.worktree-name', bar)).toHaveText('karte-12')
      await expect(find('.worktree-state', bar)).toHaveText('2 Commits voraus')
      await expect(find('.worktree-branch', bar)).toHaveText(branch)
    })

    test('öffnet aus dem Reiter „Worktrees“ die Ansicht des Worktrees und seine Session', async () => {
      await writeFile(answersFile, JSON.stringify(answers()))
      await openProject()
      await find('#sidebar-tab-worktrees').click()
      const panel = find('#sidebar-panel-worktrees')
      await expect(find('.caption', panel)).toHaveText('1 Worktree')
      const item = find(
        '//li[@data-worktree-item][.//*[contains(@class,"name")][normalize-space(.)="karte-12"]]',
        panel
      )
      await expect(find('.state', item)).toHaveText('2 Commits voraus')

      // Ein Klick auf den Eintrag: seine Sessions im Raster, der Kopf mit seinem Namen.
      await item.click()
      await expect(find('.worktree-top h1')).toHaveText('karte-12')
      await expect(tileOf(title)).toBeVisible()

      // Die Session-Zeile im Eintrag öffnet die Session.
      await find(`//button[contains(@class,"session-row")][normalize-space(.)="${title}"]`, item).click()
      await expect(find('.worktree-name', find('header.bar'))).toHaveText('karte-12')
    })
  })
})
