// Job 01 „Projekt aufnehmen“, Use Case 5 (job.md). Ordner, Einrichtung und Fenster sind echt; `git` ersetzt die
// Plattform des Testprofils (`sandboxAnswer` in tests/fakes/platform.ts). Der Sandbox-Ordner liegt im Testprofil.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  byRole,
  clickClosingWindow,
  expect,
  expectOnlyWindows,
  inPage,
  switchTo,
  test
} from '../../support/harness.mjs'
import { environmentReady, switchToNewWindow, windowTitles } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { clearSandboxes, sandboxFolders, sandboxes } from '../../support/sandboxes.mjs'

const sandboxTitle = /^Sandbox · \d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/

/** Name und Pfad der Umgebung im aktuellen Fenster. */
const shownEnvironment = () => inPage(() => window.minimap.app.environment())

/** Das aktuelle Fenster zeigt eine eingerichtete Sandbox aus dem Sandbox-Ordner; ihr Ordnername. */
async function expectSandboxWindow() {
  const { name, path } = await shownEnvironment()
  expect(name).toMatch(sandboxTitle)
  await expect(byRole('button', new RegExp(`^${name}`))).toBeVisible()
  const folder = (await sandboxFolders()).find((entry) => path.endsWith(entry)) ?? ''
  expect(folder).toMatch(/^sandbox-[a-z2-9]{6}$/)
  for (const file of ['AGENTS.md', '.minimap/setup.json', '.minimap/sandbox.json'])
    expect(existsSync(join(sandboxes, folder, file)), file).toBe(true)
  return folder
}

nordlicht(({ startPage }) => {
  test.describe('Projekt aufnehmen › Sandbox-Projekt anlegen', () => {
    test.afterAll(clearSandboxes)

    test('Zwei Sandboxes stehen nebeneinander, jede eingerichtet in ihrem eigenen Fenster', async () => {
      let start
      await test.step('Startseite', async () => {
        start = await startPage()
        await expect(byRole('button', 'Sandbox-Projekt')).toBeVisible()
      })

      let first
      let firstFolder
      await test.step('„Sandbox-Projekt“: das neue Fenster zeigt die eingerichtete Sandbox', async () => {
        await clickClosingWindow(byRole('button', 'Sandbox-Projekt'))
        first = await switchToNewWindow([start], environmentReady)
        firstFolder = await expectSandboxWindow()
      })

      await test.step('Nur dieses Fenster ist offen, die Startseite hat sich geschlossen', async () => {
        await expect.poll(() => start.isClosed()).toBe(true)
        expectOnlyWindows(first)
      })

      let secondFolder
      await test.step('Ordnerumschalter → „Sandbox-Projekt“: ein zweites Fenster mit einem anderen Ordner', async () => {
        await byRole('button', /^Sandbox · /).click()
        await byRole('menuitem', 'Sandbox-Projekt').click()
        await switchToNewWindow([first], environmentReady)
        secondFolder = await expectSandboxWindow()
        expect(secondFolder).not.toBe(firstFolder)
      })

      await test.step('Beide Fenster sind offen, das erste zeigt weiter seinen Ordner', async () => {
        const titles = await windowTitles()
        expect(titles).toHaveLength(2)
        for (const title of titles) expect(title).toMatch(sandboxTitle)
        await switchTo(first)
        expect(await expectSandboxWindow()).toBe(firstFolder)
      })

      await test.step('Im Sandbox-Ordner liegen genau diese beiden, nichts Halbes', async () => {
        expect(await sandboxFolders()).toEqual([firstFolder, secondFolder].sort())
      })
    })
  })
})
