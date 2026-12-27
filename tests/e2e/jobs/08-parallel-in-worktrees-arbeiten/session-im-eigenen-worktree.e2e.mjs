// Job 08 „Parallel in Worktrees arbeiten“, Use Case 1 (job.md).
import { join } from 'node:path'
import { byRole, expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { backToGrid } from '../../support/shared.mjs'
import { folderKey } from '../../support/folders.mjs'
import {
  answerGit,
  answerTrust,
  useStartState,
  buildSteps,
  checkInSetup,
  freshRepo,
  main,
  newSessionDialog,
  openNewSessionDialog,
  startedIn,
  tileInNewWorktree,
  worktreesDir
} from './ausgangslage.mjs'

const prompt = () => byRole('textbox', 'Erste Nachricht (optional)', newSessionDialog())
const worktreeChoice = () => byRole('combobox', 'Worktree', newSessionDialog())
/** Das Feld „Branch“ trägt den Ort des neuen Worktrees in seinem Namen. */
const branchField = () => byRole('textbox', /^Branch /, newSessionDialog())
/** Die Fußzeile der Session im Vollbild nennt ihren Worktree als Knopf (sessions/65). */
const worktreeInHeader = () => byRole('button', /^Worktree session-[0-9a-f]{4}$/, main())
/** Ein neuer Worktree heißt `session-xxxx` und liegt neben dem Ordner. */
const inNewWorktree = (cwd) => folderKey(cwd).startsWith(folderKey(join(worktreesDir, 'session-')))

nordlicht(({ openProject }) => {
  test.describe('Parallel in Worktrees arbeiten › Session in einem eigenen Worktree starten', () => {
    useStartState()

    // Claude Code fragt im nachgebauten `claude --bg` nach dem Vertrauen in den neuen Ordner
    // (tests/e2e/fixtures/fake-claude-bg.cjs) und schreibt die Session mit ihrem Startordner in agents.json.
    test('Die Session arbeitet in einem neuen Worktree neben dem Ordner, und ihre Kachel nennt ihn', async () => {
      await test.step('Umgebung Nordlicht öffnen', async () => {
        await answerGit(freshRepo())
        await openProject()
        // Erst wenn die App git kennt, lässt sich ein Worktree wählen.
        await expect(byRole('checkbox', 'Worktree', main())).toBeEnabled()
      })

      await test.step('Alt+Klick auf „Neue Session“, Auftrag eingeben', async () => {
        await openNewSessionDialog()
        await prompt().fill('Baue die Karte.')
        await expect(prompt()).toHaveValue('Baue die Karte.')
      })

      await test.step('Worktree „Neuer Worktree“ wählen', async () => {
        await worktreeChoice().selectOption({ label: 'Neuer Worktree' })
        await expect(branchField()).toHaveValue(/^minimap\/session-[0-9a-f]{4}$/)
      })

      await test.step('Der Auftrag sagt dem Agenten, wo er arbeitet', async () => {
        await expect(prompt()).toHaveValue(
          /^Baue die Karte\.\n\nDu arbeitest im Worktree session-[0-9a-f]{4} \(Branch minimap\/session-[0-9a-f]{4}, Basis main\)\. Committe auf diesem Branch und merge nicht selbst\.$/
        )
      })

      await test.step('„Starten“', async () => {
        await byRole('button', /^Starten/, newSessionDialog()).click()
        await expect(buildSteps()).toContainText('Worktree angelegt')
      })

      await test.step('Claude Code fragt im Terminal nach dem Vertrauen, „j“', async () => {
        await answerTrust()
        await expect(worktreeInHeader()).toBeVisible()
      })

      await test.step('Zurück ins Raster', async () => {
        await backToGrid()
        await expect(tileInNewWorktree()).toBeVisible()
      })

      await test.step('Die Session startete im neuen Worktree', async () => {
        await startedIn('vertraut1', inNewWorktree)
      })
    })

    // Der Befehl der Vorbereitung läuft wirklich, in cmd.exe oder /bin/sh, und scheitert mit Code 3.
    // Mit dem Auftrag „langsamer Start“ gelingt `claude --bg` ohne Terminal (tests/fakes/platform.ts).
    test('Ein gescheiterter Befehl der Vorbereitung zeigt seine Ausgabe, und die Session startet trotzdem im Worktree', async () => {
      const failing = 'echo vorbereitung-kaputt && exit 3'

      await test.step('Umgebung Nordlicht mit Befehlen für die Vorbereitung öffnen', async () => {
        await checkInSetup(failing)
        await answerGit(freshRepo())
        await openProject()
        await expect(byRole('checkbox', 'Worktree', main())).toBeEnabled()
      })

      await test.step('Alt+Klick auf „Neue Session“, „Neuer Worktree“ wählen', async () => {
        await openNewSessionDialog()
        await worktreeChoice().selectOption({ label: 'Neuer Worktree' })
        await expect(branchField()).toHaveValue(/^minimap\/session-[0-9a-f]{4}$/)
      })

      await test.step('Auftrag „langsamer Start“ eingeben, „Starten“', async () => {
        await prompt().fill('langsamer Start')
        await byRole('button', /^Starten/, newSessionDialog()).click()
        await expect(buildSteps()).toContainText('Befehle der Vorbereitung ausführen?')
      })

      await test.step('„Ausführen“', async () => {
        await byRole('button', 'Ausführen', buildSteps()).click()
        await expect(buildSteps()).toContainText(`„${failing}“ endete mit Code 3.`)
      })

      await test.step('Die Ausgabe des Befehls steht aufgeklappt da', async () => {
        // Hinter dem Befehl steht, was er wirklich ausgab.
        await expect(buildSteps()).toContainText(/exit 3\s+vorbereitung-kaputt/)
      })

      await test.step('„Trotzdem starten“', async () => {
        await byRole('button', 'Trotzdem starten', buildSteps()).click()
        await expect(worktreeInHeader()).toBeVisible()
      })

      await test.step('Die Session startete im neuen Worktree', async () => {
        await startedIn('langsam', inNewWorktree)
      })
    })
  })
})
