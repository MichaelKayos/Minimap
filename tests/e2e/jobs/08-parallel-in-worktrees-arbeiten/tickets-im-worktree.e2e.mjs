// Job 08 „Parallel in Worktrees arbeiten“, Use Case 4 (job.md).
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, inPage, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project, sidebarTab } from '../../support/shared.mjs'
import { setSettings } from '../../support/start-state.mjs'
import {
  answerGit,
  useStartState,
  main,
  put,
  repoWithWorktree,
  repoWithoutWorktrees,
  worktreesDir
} from './ausgangslage.mjs'

const name = 'alpha-02'
const branch = 'minimap/alpha/02-zwei'
const worktree = join(worktreesDir, name)
const ticketIn = (base, file) => join(base, '.scratch', 'alpha', 'issues', file)
const ticketText = (title) =>
  `# ${title}\n\n**Status:** ready-for-agent\n\n## Abnahmekriterien\n\n- [ ] a\n- [ ] b\n\n## Comments\n`
/** Git nennt den Worktree `alpha-02` des Tickets #02 neben dem Hauptordner, oder ihn nicht mehr. */
const withWorktree = () => repoWithWorktree({ name, branch })

const board = () => byRole('region', 'Alpha', main())
const column = (title) => byRole('region', title, board())
const details = () => byRole('complementary', 'Ticket-Details')
/** Die Karte eines Tickets: der Artikel mit dem Knopf seines Titels. */
const card = (title) =>
  board()
    .getByRole('article')
    .filter({ has: page().getByRole('button', { name: title, exact: true }) })

/** Feature Alpha im Hauptordner und im Worktree; dort ist #02 geändert und #05 neu. */
async function seedTickets() {
  for (const base of [project, worktree]) {
    await put(join(base, '.scratch', 'alpha', 'spec.md'), '# Alpha\n')
    await put(ticketIn(base, '02-zwei.md'), ticketText('02: Zwei'))
    await put(ticketIn(base, '03-drei.md'), ticketText('03: Drei'))
  }
  await put(ticketIn(worktree, '02-zwei.md'), ticketText('02: Zwei im Worktree'))
  await put(ticketIn(worktree, '05-fuenf.md'), ticketText('05: Fünf'))
}

/** Feature Backlog über den Bereich im Ribbon, dann das Board Alpha aus der Liste der Seitenleiste. */
async function openBoard() {
  await sidebarTab('features').click()
  const features = byRole('region', 'Feature Backlog', byRole('complementary', 'Seitenleiste'))
  await byRole('listitem', /^Alpha, /, features).click()
}

nordlicht(({ openProject }) => {
  test.describe('Parallel in Worktrees arbeiten › Tickets aus Worktrees im Board sehen', () => {
    useStartState()
    // Eine Journey davor kann Liste oder „Nur offene“ gewählt haben; die Einstellungen gelten für alle Fenster.
    let settingsBefore
    test.beforeEach(async () => {
      settingsBefore = await inPage(() => window.minimap.settings.all())
      await setSettings({ workflowOpenOnly: false, workflowLayout: 'board' })
    })
    test.afterEach(async () => {
      await setSettings({
        workflowOpenOnly: settingsBefore.workflowOpenOnly,
        workflowLayout: settingsBefore.workflowLayout
      })
    })

    test('Abhaken schreibt in die Fassung aus dem Worktree, und „Als Datei öffnen“ zeigt sie nur lesend', async () => {
      await test.step('Umgebung Nordlicht öffnen, Board Alpha', async () => {
        await seedTickets()
        await answerGit(withWorktree())
        await openProject()
        await openBoard()
        await expect(byRole('button', 'Zwei im Worktree', column('Bereit'))).toBeVisible()
      })

      await test.step('Auch das im Worktree neue Ticket trägt „im Worktree alpha-02“', async () => {
        await expect(card('Fünf')).toContainText(new RegExp(`im Worktree\\s*${name}`))
      })

      await test.step('Ein Ticket nur im Hauptordner trägt es nicht', async () => {
        await expect(card('Drei')).not.toContainText('im Worktree')
      })

      await test.step('„Zwei im Worktree“ öffnen', async () => {
        await byRole('button', 'Zwei im Worktree', board()).click()
        await expect(details()).toContainText(new RegExp(`im Worktree\\s*${name}`))
      })

      await test.step('Kriterium „a“ abhaken', async () => {
        await byRole('checkbox', 'a', details()).click()
        await expect
          .poll(() => readFile(ticketIn(worktree, '02-zwei.md'), 'utf8'), {
            message: 'Das Kriterium fehlt im Worktree.'
          })
          .toContain('- [x] a')
      })

      await test.step('Der Hauptordner bleibt, wie er war', async () => {
        expect(await readFile(ticketIn(project, '02-zwei.md'), 'utf8')).toBe(ticketText('02: Zwei'))
      })

      await test.step('„Als Datei öffnen“', async () => {
        await byRole('button', 'Als Datei öffnen', details()).click()
        await expect(byRole('heading', '02: Zwei im Worktree')).toBeVisible()
      })

      await test.step('Die Kopie aus dem Worktree lässt sich nicht bearbeiten', async () => {
        await expect(byRole('textbox', 'Text der Datei')).not.toBeAttached()
      })

      await test.step('Die Kopie zeigt den abgehakten Stand aus dem Worktree', async () => {
        // Die Vorschau zeigt die Kriterien als Kästchen ohne eigenen Namen, in der Reihenfolge der Datei: a, b.
        const criteria = byRole('group', 'Workspace').getByRole('article').getByRole('checkbox')
        await expect(criteria).toHaveCount(2)
        await expect(criteria.first()).toBeChecked()
        await expect(criteria.last()).not.toBeChecked()
      })
    })

    // Der Beobachter fragt git alle fünf bis zwanzig Sekunden.
    test('Ist der Worktree aufgeräumt, zeigt das Board wieder die Tickets des Hauptordners', async () => {
      await test.step('Umgebung Nordlicht öffnen, Board Alpha', async () => {
        await seedTickets()
        await answerGit(withWorktree())
        await openProject()
        await openBoard()
        await expect(byRole('button', 'Zwei im Worktree', column('Bereit'))).toBeVisible()
        await expect(card('Fünf')).toBeVisible()
      })

      await test.step('Git nennt den Worktree nicht mehr', async () => {
        await answerGit(repoWithoutWorktrees())
        await expect(byRole('button', 'Zwei', column('Bereit'))).toBeVisible({ timeout: 30_000 })
      })

      await test.step('Das Ticket, das es nur im Worktree gab, ist weg', async () => {
        await expect(byRole('button', 'Fünf', board())).not.toBeAttached()
      })
    })
  })
})
