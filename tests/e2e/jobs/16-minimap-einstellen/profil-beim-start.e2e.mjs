// Job 16 „Minimap einstellen“, Use Case 12 (job.md, cli-aufrufe/31). Echt sind der Teil „Aufruf“ der Seite
// Einstellungen, `cli-calls.json` über IPC und Hauptprozess, der Dialog „Neue Session“ mit den Profilen und der Start
// im Terminal über den Startdienst bis zum Prozess. `claude --bg` ist nachgebaut (tests/fakes/platform.ts): Über Pipes
// scheitert der Start ohne erste Nachricht am Vertrauen; im Terminal schreibt tests/e2e/fixtures/fake-claude-bg.cjs
// seinen Aufruf nach `start-args.json` und fragt wie Claude Code; der Versuch über Pipes schreibt seinen nach
// `pipe-start-args.json`. Die Abweichung von `claude.terminal` wirkt auf beiden (Q44: der Dialogstart folgt dem
// Terminalprofil, auch über Pipes). Profile, Namen, Warnung und Bestätigung im Dialog prüfen
// tests/unit/renderer/src/components/dialogs/NewSessionDialog.test.ts und NewSessionDialog.full.test.ts, Werte und
// Zusammensetzung tests/unit/shared/cli-calls/start-profiles.test.ts.
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, inPage, keys, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { allSessions } from '../../support/shared.mjs'
import { restoreAgents } from '../../support/start-state.mjs'
import { outlineEntry, pageHeading, selectNamed, settingsButton, useStartState } from './ausgangslage.mjs'

const startArgs = join(e2eRoot, 'start-args.json')
const pipeStartArgs = join(e2eRoot, 'pipe-start-args.json')
/** Der Aufruf, mit dem das Terminal `claude --bg` startete; leer, bis es lief. */
const startedWith = () => readFile(startArgs, 'utf8').then(JSON.parse, () => [])
/** Der Aufruf des ersten Versuchs über Pipes; leer, bis er lief. */
const pipeStartedWith = () => readFile(pipeStartArgs, 'utf8').then(JSON.parse, () => [])
/** Der Modus der Abweichung und die Datei der Session mit dem Server `minimap` (agenten-zugriff/27), sonst nichts. */
const expectedCall = [
  '--bg',
  '--permission-mode=dontAsk',
  expect.stringMatching(/^--mcp-config=.*session-[0-9a-f-]+\.json$/)
]
/** Was das Terminal zeigt, in dem Claude Code beim Start nachfragt. */
// ohne Namen: xterm-Zeilen haben keinen Namen.
const question = () => inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')
/** Die Gruppe eines Profils im Block „Profile“, nach seinem Namen. */
const profileGroup = (name) =>
  page()
    .getByRole('group')
    .filter({ has: page().getByText(name, { exact: true }) })
    .last()

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Ein Profil beim Start abbilden', () => {
    useStartState()
    // Die Abweichungen hält der Hauptprozess im Speicher, die gemerkte Wahl ebenso: zurück über die App.
    test.afterEach(async () => {
      await inPage(async () => {
        await window.minimap.cliCalls.resetOverride({ scope: 'profiles', path: 'claude.terminal' })
        await window.minimap.newSession.resetChoices()
      }).catch((error) => console.warn(`Abweichung oder Wahl nicht zurückgesetzt: ${error?.message ?? error}`))
      await restoreAgents()
      await rm(startArgs, { force: true })
      await rm(pipeStartArgs, { force: true })
    })

    // 1. Umgebung Nordlicht öffnen, „Einstellungen“, „Anbieter“ › „Aufruf“ → der Teil „Aufruf“ mit Claude Code.
    // 2. Weg „Terminal“ → der Block „Profile“ mit „Arbeitsordner freigeben“, Zustand „Vorgabe“.
    // 3. „Freigabemodus“ von „Arbeitsordner freigeben“ auf „Nicht fragen“ → Zustand „geändert · 1“.
    // 4. „Sessions“, „Mit Optionen“ → der Dialog „Neue Session“ bietet die Profile, nicht die Wörter der CLI.
    // 5. Profil „Arbeitsordner freigeben“, „Starten“ → Claude Code fragt im Terminal nach dem Vertrauen.
    // 6. → der Versuch über Pipes und das Terminal starteten `claude --bg --permission-mode=dontAsk` (Q44)
    //    mit der Datei für den Server `minimap`.
    // 7. „j“ → Claude Code hat die Session angelegt (agents.json).
    test('Die Abweichung eines Profils aus „Aufruf“ steht im Aufruf der gestarteten Session', async () => {
      const dialog = () => byRole('dialog', 'Neue Session')
      const workspace = () => profileGroup('Arbeitsordner freigeben')
      /** Der Zustand des Profils als Wort in seiner Kopfzeile; die Zeilen darunter haben ihr eigenes. */
      const workspaceState = () => workspace().getByRole('status').first()

      await test.step('Einstellungen › Anbieter › Aufruf', async () => {
        await openProject()
        await settingsButton().click()
        await outlineEntry('Anbieter').click()
        await outlineEntry('Aufruf').click()
        await expect(pageHeading('Anbieter / Aufruf')).toBeVisible()
        await expect(byRole('button', 'Claude Code')).toHaveAttribute('aria-pressed', 'true')
      })

      await test.step('Weg „Terminal“: der Block „Profile“', async () => {
        await selectNamed('Weg').selectOption('claude.terminal')
        await expect(byRole('heading', 'Profile')).toBeVisible()
        await expect(workspaceState()).toHaveText('Vorgabe')
      })

      await test.step('„Freigabemodus“ von „Arbeitsordner freigeben“ auf „Nicht fragen“', async () => {
        await workspace().getByRole('combobox', { name: 'Freigabemodus' }).selectOption('dontAsk')
        await expect(workspaceState()).toHaveText('geändert · 1')
      })

      await test.step('„Mit Optionen“ bietet die Profile', async () => {
        await allSessions()
        await byRole('button', 'Mit Optionen').click()
        await expect(dialog()).toBeVisible()
        await expect(byRole('option', 'Arbeitsordner freigeben', dialog())).toBeAttached()
        await expect(byRole('option', 'Änderungen annehmen', dialog())).not.toBeAttached()
      })

      await test.step('„Arbeitsordner freigeben“, „Starten“: Claude Code fragt im Terminal', async () => {
        await selectNamed('Berechtigungsmodus', dialog()).selectOption('workspace')
        await byRole('button', /^Starten/, dialog()).click()
        await expect.poll(question, { timeout: 15_000 }).toContain('Vertraust du diesem Ordner?')
      })

      await test.step('Der Aufruf über Pipes und im Terminal trägt den Modus der Abweichung', async () => {
        await expect.poll(pipeStartedWith).toEqual(expectedCall)
        await expect.poll(startedWith).toEqual(expectedCall)
      })

      await test.step('„j“: die neue Session läuft', async () => {
        await keys('j')
        await expect.poll(() => readFile(join(e2eRoot, 'agents.json'), 'utf8')).toContain('vertraut1')
      })
    })
  })
})
