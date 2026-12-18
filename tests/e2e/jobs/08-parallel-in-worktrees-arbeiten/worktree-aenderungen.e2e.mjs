// Job 08 „Parallel in Worktrees arbeiten“, Use Case 6 (job.md).
import { appendFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Key, byRole, expect, keys, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import {
  answerGit,
  useStartState,
  gitPath,
  main,
  put,
  repoWithWorktree,
  showWorktrees,
  statusArgs,
  worktreeEntry,
  worktreesDir
} from './ausgangslage.mjs'

const name = 'karte-12'
const branch = 'minimap/board/12-karte'
const worktree = join(worktreesDir, name)
const note = join(worktree, 'notiz.md')
const commit = 'b'.repeat(40)
const read = ['--no-optional-locks', '--no-replace-objects']
const options = ['--no-color', '--no-ext-diff', '--no-textconv']
const merges = ['-c', 'log.diffMerges=separate']
const show = ['show', ...options, '--no-show-signature', '--root', '-m', '--first-parent']

/**
 * Ein Commit voraus, der `src/karte.ts` ändert und `src/alt.ts` umbenennt; im Branch dazu `src/weg.ts`
 * gelöscht, im Ordner `notiz.md`, die git nicht verfolgt.
 */
const answers = () => [
  { args: statusArgs, cwd: gitPath(worktree), stdout: `# branch.oid ${commit}\0# branch.head ${branch}\0? notiz.md\0` },
  ...repoWithWorktree({ name, branch, ahead: 1 }),
  {
    args: ['log', '--no-color', '--no-show-signature', '-z', '--max-count=100', '*', `main..${branch}`, '--'],
    cwd: project,
    stdout: `${commit}\0Ada Lovelace\0${Math.floor(Date.now() / 1000) - 120}\0Karte: erste Fassung\0`
  },
  {
    args: ['diff', ...options, '-z', '--raw', '--numstat', '-M', `main...${branch}`, '--'],
    cwd: project,
    stdout:
      ':100644 100644 1111111 2222222 M\0src/karte.ts\0:100644 000000 3333333 0000000 D\0src/weg.ts\0' +
      '1\t1\tsrc/karte.ts\0' +
      '0\t1\tsrc/weg.ts\0'
  },
  {
    args: ['--literal-pathspecs', 'diff', ...options, '-M', `main...${branch}`, '--', 'src/karte.ts'],
    cwd: project,
    stdout:
      'diff --git a/src/karte.ts b/src/karte.ts\nindex 1111111..2222222 100644\n' +
      '--- a/src/karte.ts\n+++ b/src/karte.ts\n@@ -1,2 +1,2 @@\n eins\n-zwei\n+ZWEI\n'
  },
  {
    args: [...read, 'show', '-s', '--no-color', '--no-show-signature', '-z', '*', commit, '--'],
    cwd: project,
    stdout: `${commit}\0${'d'.repeat(40)}\0Ada Lovelace\x001796910800\0Karte: erste Fassung\n\nPlatz für den Status\n\0`
  },
  {
    args: [...read, ...merges, ...show, '-z', '--raw', '--numstat', '-M', '--format=', commit, '--'],
    cwd: project,
    stdout:
      ':100644 100644 1111111 2222222 M\0src/karte.ts\0:100644 100644 4444444 5555555 R090\0src/alt.ts\0src/neu.ts\0' +
      '1\t1\tsrc/karte.ts\0' +
      '1\t0\t\0src/alt.ts\0src/neu.ts\0'
  },
  {
    args: [
      ...read,
      ...merges,
      '--literal-pathspecs',
      ...show,
      '-M',
      '--format=',
      commit,
      '--',
      'src/neu.ts',
      'src/alt.ts'
    ],
    cwd: project,
    stdout:
      'diff --git a/src/alt.ts b/src/neu.ts\nsimilarity index 90%\nrename from src/alt.ts\nrename to src/neu.ts\n' +
      'index 4444444..5555555 100644\n--- a/src/alt.ts\n+++ b/src/neu.ts\n@@ -1 +1,2 @@\n eins\n+im Commit\n'
  }
]

const diffOf = (path) => byRole('button', `Diff von ${path}`, main())
/** Eine Zeile des Diffs; sie nennt ihre Art, auch ohne Farbe. */
const line = (kind, text) => main().getByRole('row').filter({ hasText: kind }).filter({ hasText: text })
const wayBack = () => main().getByRole('navigation', { name: 'Rückweg' }).getByRole('button', { name })
const commitRow = () => byRole('button', /Karte: erste Fassung/, main())

nordlicht(({ openProject }) => {
  test.describe('Parallel in Worktrees arbeiten › Die Änderungen eines Worktrees durchsehen', () => {
    useStartState()

    async function openWorktree() {
      await put(note, 'noch offen\n')
      await answerGit(answers())
      await openProject()
      await showWorktrees()
      await worktreeEntry(name).click()
      await expect(byRole('heading', name, main())).toBeVisible()
    }

    test('öffnet aus dem Diff die Dateiprüfung mit derselben Datei', async () => {
      await openWorktree()
      await diffOf('src/karte.ts').click()
      await byRole('button', 'Dateien prüfen', main()).click()
      await expect(
        main()
          .getByText(/Datei 1 von/)
          .first()
      ).toBeVisible()
      await expect(main().getByRole('row').filter({ hasText: 'hinzugefügt' }).first()).toBeVisible()
      await expect(main().getByRole('row').filter({ hasText: 'entfernt' }).first()).toBeVisible()
    })

    test('± zeigt den Diff einer Datei, und zurück steht der Fokus auf ihr', async () => {
      await test.step('Umgebung Nordlicht öffnen, Eintrag karte-12 anklicken', async () => {
        await openWorktree()
        await expect(diffOf('src/weg.ts')).toBeVisible()
      })

      await test.step('Geänderte Dateien nach „KARTE“ filtern', async () => {
        await main().getByLabel('Geänderte Dateien filtern').fill('KARTE')
        await expect(diffOf('src/weg.ts')).not.toBeAttached()
        await expect(diffOf('src/karte.ts')).toBeVisible()
      })

      await test.step('± an src/karte.ts', async () => {
        await diffOf('src/karte.ts').click()
        await expect(byRole('heading', 'src/karte.ts', main())).toBeVisible()
        await expect(line('entfernt', 'zwei')).toBeVisible()
        await expect(line('hinzugefügt', 'ZWEI')).toBeVisible()
      })

      await test.step('Zurück zur Ansicht', async () => {
        await wayBack().click()
        await expect(byRole('button', 'src/karte.ts', main())).toBeFocused()
      })

      await test.step('± an der nicht verfolgten notiz.md', async () => {
        await diffOf('notiz.md').click()
        await expect(line('hinzugefügt', 'noch offen')).toBeVisible()
      })

      await test.step('Ein Agent schreibt weiter in die Datei', async () => {
        await appendFile(note, 'und weiter\n')
        // Der Beobachter sieht alle fünf bis zwanzig Sekunden nach.
        await expect(line('hinzugefügt', 'und weiter')).toBeVisible({ timeout: 30_000 })
      })

      await test.step('Esc', async () => {
        await keys(Key.Escape)
        await expect(byRole('button', 'notiz.md', main())).toBeFocused()
      })
    })

    test('Ein Commit klappt auf zu Nachricht und Dateien und bleibt nach dem Diff offen', async () => {
      await test.step('Umgebung Nordlicht öffnen, Eintrag karte-12 anklicken', async () => {
        await openWorktree()
        await expect(commitRow()).toHaveAttribute('aria-expanded', 'false')
      })

      await test.step('Enter auf dem Commit', async () => {
        await commitRow().focus()
        await keys(Key.Enter)
        await expect(main()).toContainText('Platz für den Status')
        await expect(diffOf('src/karte.ts in bbbbbbbb')).toBeVisible()
      })

      await test.step('± an der umbenannten Datei', async () => {
        await diffOf('src/neu.ts in bbbbbbbb').click()
        await expect(line('hinzugefügt', 'im Commit')).toBeVisible()
        await expect(main()).toContainText('Commit bbbbbbbb')
      })

      await test.step('Zurück zur Ansicht', async () => {
        await wayBack().click()
        await expect(commitRow()).toHaveAttribute('aria-expanded', 'true')
        await expect(page().getByRole('button', { name: /src\/alt\.ts.*src\/neu\.ts/ })).toBeFocused()
      })
    })
  })
})
