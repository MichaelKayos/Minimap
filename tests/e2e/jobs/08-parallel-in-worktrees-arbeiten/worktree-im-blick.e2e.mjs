// Job 08 „Parallel in Worktrees arbeiten“, Use Case 2 (job.md).
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import {
  answerGit,
  useStartState,
  gitDir,
  main,
  repoWithWorktree,
  showWorktrees,
  tileOf,
  worktreeEntry,
  worktreesDir
} from './ausgangslage.mjs'

const name = 'karte-12'
const branch = 'minimap/board/12-karte'
const title = 'Karte im Worktree bauen'
const worktree = join(worktreesDir, name)
/** Dazu, was die Ansicht des Worktrees liest: ein Commit voraus und eine geänderte Datei. */
const details = () => [
  ...repoWithWorktree({ name, branch }),
  { args: ['rev-list', '--count', `${branch}..main`, '--'], cwd: project, stdout: '1\n' },
  {
    args: ['log', '--no-color', '--no-show-signature', '-z', '--max-count=100', '*', `main..${branch}`, '--'],
    cwd: project,
    stdout: `${'b'.repeat(40)}\0Ada Lovelace\0${Math.floor(Date.now() / 1000) - 120}\0Karte: erste Fassung\0`
  },
  {
    args: [
      'diff',
      '--no-color',
      '--no-ext-diff',
      '--no-textconv',
      '-z',
      '--raw',
      '--numstat',
      '-M',
      `main...${branch}`,
      '--'
    ],
    cwd: project,
    stdout: ':100644 100644 1111111 2222222 M\0src/karte.ts\0' + '12\t3\tsrc/karte.ts\0'
  }
]
const viewHeading = () => byRole('heading', name, main())
const headerLink = () => byRole('button', `Worktree ${name}`, main())
/** Die Statusleiste unten im Fenster. */
const statusBar = () => page().getByRole('contentinfo')

nordlicht(({ openProject }) => {
  test.describe('Parallel in Worktrees arbeiten › Sehen, wie weit ein Worktree ist', () => {
    const { runInBackground } = useStartState()

    // Antworten von git aus `git-antworten.json`; die Session im Worktree kommt von außen, über agents.json.
    test('Kachel, Reiter, Ansicht und Fußzeile der Session nennen den Worktree mit Zustand, Commits und Dateien', async () => {
      await test.step('Umgebung Nordlicht öffnen, im Worktree karte-12 läuft eine Session', async () => {
        await runInBackground({ id: 'worktree23', name: title, folder: worktree })
        await answerGit(details())
        await openProject()
        await expect(tileOf(title)).toContainText(new RegExp(`Worktree\\s*${name}`))
      })

      await test.step('Bereich „Worktrees“', async () => {
        await showWorktrees()
        await expect(worktreeEntry(name, '2 Commits voraus')).toBeVisible()
      })

      await test.step('Eintrag karte-12 anklicken', async () => {
        await worktreeEntry(name).click()
        await expect(viewHeading()).toBeVisible()
      })

      await test.step('Die Ansicht nennt seine Commits', async () => {
        await expect(byRole('region', /^Commits/, main())).toContainText('Karte: erste Fassung')
      })

      await test.step('Die Ansicht nennt die geänderten Dateien', async () => {
        const row = main()
          .getByRole('listitem')
          .filter({ has: page().getByRole('button', { name: 'Diff von src/karte.ts', exact: true }) })
        await expect(row).toContainText('geändert')
        await expect(byRole('img', '12 hinzugefügt, 3 entfernt', row)).toBeVisible()
      })

      await test.step('In der Ansicht steht nur die Session des Worktrees', async () => {
        await expect(main().getByRole('article')).toHaveCount(1)
      })

      await test.step('Die Session im Eintrag öffnen', async () => {
        await byRole('button', title, worktreeEntry(name)).click()
        await expect(byRole('heading', title, main())).toBeVisible()
      })

      await test.step('Die Fußzeile der Session nennt Worktree und Zustand', async () => {
        // Der Zustand steht als Wort neben dem Namen, in der Fußzeile unter dem Terminal (sessions/65).
        await expect(
          main()
            .getByRole('group', { name: 'Angaben zur Session', exact: true })
            .filter({ has: page().getByRole('button', { name: `Worktree ${name}`, exact: true }) })
        ).toContainText('2 Commits voraus')
      })

      await test.step('Klick auf den Worktree in der Fußzeile', async () => {
        await headerLink().click()
        await expect(viewHeading()).toBeVisible()
      })

      await test.step('Der Rückweg im Bereich Arbeitsstände führt zu den Arbeitsständen (M15, Ticket 74)', async () => {
        await byRole('button', 'Arbeitsstände', main()).click()
        await expect(byRole('heading', 'Arbeitsstände', main())).toBeVisible()
      })
    })

    // Ohne git: Den Branch liest der Hauptprozess aus `.git/HEAD`, der Dateiwächter meldet jeden Wechsel (ADR 0017).
    test('Die Statusleiste nennt den Branch des Ordners und folgt einem Wechsel', async () => {
      await test.step('Umgebung Nordlicht ohne Git öffnen', async () => {
        await openProject()
        await expect(statusBar()).not.toContainText('codex/anzeige')
      })

      await test.step('Von außen auf den Branch codex/anzeige wechseln', async () => {
        await mkdir(gitDir)
        await writeFile(join(gitDir, 'HEAD'), 'ref: refs/heads/codex/anzeige\n')
        await expect(statusBar()).toContainText('codex/anzeige')
      })

      await test.step('Von außen einen Commit auschecken', async () => {
        await writeFile(join(gitDir, 'HEAD'), 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678\n')
        await expect(statusBar()).toContainText('a1b2c3d')
      })
    })
  })
})
