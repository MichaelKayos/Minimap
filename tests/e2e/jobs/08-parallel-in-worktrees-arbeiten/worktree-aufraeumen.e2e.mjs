// Job 08 „Parallel in Worktrees arbeiten“, Use Case 5 (job.md).
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import {
  answerGit,
  useStartState,
  folderExists,
  gitPath,
  repoWithWorktree,
  showWorktrees,
  sidebarPanel,
  statusArgs,
  worktreeEntry,
  worktreesDir
} from './ausgangslage.mjs'

// Ein eigener Name: Das Gedächtnis im Testprofil merkt ihn danach als entfernt.
const name = 'aufraeumen-35'
const branch = 'minimap/terminal/35-aufraeumen'
const worktree = join(worktreesDir, name)
const branchHead = 'b'.repeat(40)

/**
 * Antworten wie von git 2.48.1; `ahead`: Commits voraus. Zusammengeführt steht der Hauptordner auf dem
 * Commit des Branches: Erst ein neuer HEAD lässt den Beobachter wieder zählen. Ohne Sperre, denn von
 * diesem Worktree weiß Minimap nicht, dass er seiner ist, und eine fremde löst es nie.
 */
function answers(ahead) {
  const mainHead = ahead === 0 ? branchHead : 'd'.repeat(40)
  const clean = { cwd: gitPath(worktree), stdout: `# branch.oid ${branchHead}\0# branch.head ${branch}\0` }
  return [
    ...repoWithWorktree({ name, branch, ahead, locked: false, mainHead }),
    { args: [...statusArgs, '--untracked-files=all'], ...clean },
    {
      args: ['merge-base', '--is-ancestor', '--', branch, mainHead],
      cwd: project,
      stdout: '',
      exitCode: ahead === 0 ? 0 : 1
    },
    {
      args: ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory', '--no-empty-directory', '-z'],
      cwd: gitPath(worktree),
      stdout: '.env\0node_modules/\0'
    },
    // Das Ersatzteil von git löscht den Ordner und nimmt den Worktree aus der Liste.
    {
      args: [
        '-c',
        'status.showUntrackedFiles=all',
        '-c',
        'core.longpaths=true',
        'worktree',
        'remove',
        '--',
        gitPath(worktree)
      ],
      cwd: project,
      stdout: '',
      removesWorktree: true
    },
    { args: ['branch', '-d', '--', branch], cwd: project, stdout: '', exitCode: ahead === 0 ? 0 : 1 }
  ]
}
const question = () => byRole('alertdialog', `${name} aufräumen?`)

nordlicht(({ openProject }) => {
  test.describe('Parallel in Worktrees arbeiten › Einen zusammengeführten Worktree aufräumen', () => {
    useStartState()

    // Der Beobachter fragt git alle fünf bis zwanzig Sekunden; erst voraus, dann zusammengeführt.
    test('Nach der Rückfrage sind Worktree und Ordner weg', async () => {
      await test.step('Umgebung Nordlicht öffnen, der Worktree ist zwei Commits voraus; Bereich „Worktrees“', async () => {
        await mkdir(worktree, { recursive: true })
        await answerGit(answers(2))
        await openProject()
        await showWorktrees()
        await expect(worktreeEntry(name, '2 Commits voraus')).toBeVisible()
      })

      await test.step('Aufräumen gibt es noch nicht', async () => {
        await expect(worktreeEntry(name)).not.toContainText('Aufräumen')
      })

      await test.step('Die Basis bekommt den Branch', async () => {
        await answerGit(answers(0))
        await expect(worktreeEntry(name, 'zusammengeführt')).toBeVisible({ timeout: 30_000 })
      })

      await test.step('Rechtsklick auf den Eintrag, „Aufräumen“', async () => {
        await worktreeEntry(name).click({ button: 'right' })
        await byRole('menuitem', 'Aufräumen').click()
        // Ignorierte Dateien gehen mit dem Ordner verloren; die Rückfrage nennt sie.
        await expect(question()).toContainText('.env')
      })

      await test.step('„Aufräumen“ bestätigen', async () => {
        await byRole('button', 'Aufräumen', question()).click()
        await expect(question()).not.toBeAttached()
      })

      await test.step('Der Bereich nennt keinen Worktree mehr', async () => {
        await expect(sidebarPanel()).toContainText('Keine Worktrees', { timeout: 30_000 })
      })

      await test.step('Der Ordner des Worktrees ist weg', async () => {
        await expect.poll(() => folderExists(worktree)).toBe(false)
      })
    })
  })
})
