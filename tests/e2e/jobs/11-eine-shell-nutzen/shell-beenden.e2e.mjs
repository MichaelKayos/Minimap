// Job 11 „Eine Shell nutzen“, Use Case 2 (job.md). Die Shell ist tests/e2e/fixtures/fake-shell.cjs; sie startet
// hier kein Kindprogramm, darum fragt „Terminal schließen“ nicht (der Hauptprozess sieht ihre Prozesse echt).
import { Key, byRole, expect, keys, test } from '../../support/harness.mjs'
import { projectName } from '../../fixtures/fixtures.mjs'
import { backToGrid, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  bufferText,
  kept,
  newTerminal,
  shellInput,
  shellPane,
  shellStage,
  shellTile,
  tileOf
} from './ausgangslage.mjs'

const title = `Terminal · ${projectName}`

/** Umgebung Nordlicht öffnen und eine Shell starten; sie meldet sich mit der Tastatur darin. */
async function openShell(openProject) {
  await openProject()
  // Im Bereich Sessions hieße auch das Plus der Gruppe „Terminals“ so.
  await sidebarTab('explorer').click()
  await newTerminal().click()
  await expect.poll(bufferText).toContain('fake$')
  await expect(shellInput()).toBeFocused()
}

nordlicht(({ openProject }) => {
  test.describe('Eine Shell nutzen › Shell beenden', () => {
    useStartState()

    test('✕ schließt nur das Feld, „Terminal schließen“ beendet die Shell', async () => {
      await test.step('Umgebung Nordlicht öffnen, „Neues Terminal“', async () => {
        await openShell(openProject)
        await expect(byRole('heading', title)).toBeVisible()
      })

      await test.step('✕ „Feld schließen“ in der Kopfzeile', async () => {
        await byRole('button', 'Feld schließen', shellPane()).click()
        await expect(byRole('button', 'Session oder Terminal wählen')).toBeVisible()
      })

      await test.step('Zurück zum Raster: die Kachel sagt „offen“', async () => {
        await backToGrid()
        await expect(tileOf(title)).toContainText('offen')
      })

      await test.step('Kachel öffnen', async () => {
        await shellTile(title).click()
        await expect(shellInput()).toBeFocused()
      })

      await test.step('„Weitere Aktionen“ in der Kopfzeile', async () => {
        await byRole('button', 'Weitere Aktionen', shellPane()).click()
        await expect(byRole('menuitem', 'Terminal schließen')).toBeVisible()
      })

      await test.step('„Terminal schließen“ wählen: ohne Rückfrage, Feld und Kachel gehen', async () => {
        await byRole('menuitem', 'Terminal schließen').click()
        await expect(shellTile(title)).toHaveCount(0)
      })

      await test.step('Der Hauptprozess hält keine Shell mehr', async () => {
        await expect.poll(kept).toEqual([])
      })
    })

    test('`exit 3` lässt die Shell „beendet (Code 3)“ stehen, „Neu öffnen“ startet eine neue, `exit` nimmt sie mit', async () => {
      let first

      await test.step('Umgebung Nordlicht öffnen, „Neues Terminal“', async () => {
        await openShell(openProject)
        ;[first] = await kept()
        expect(first?.ended).toBe(false)
      })

      await test.step('`exit 3` tippen, Enter', async () => {
        await keys('exit 3', Key.Enter)
        await expect(shellPane()).toContainText('beendet (Code 3)')
      })

      await test.step('Die letzte Ausgabe bleibt lesbar', async () => {
        await expect.poll(bufferText).toContain('fake$ exit 3')
      })

      await test.step('„Neu öffnen“', async () => {
        await byRole('button', 'Neu öffnen', shellPane()).click()
        await expect(shellPane()).toContainText('offen')
      })

      await test.step('Eine neue Shell meldet sich; die alte hat der Hauptprozess vergessen', async () => {
        await expect
          .poll(async () => (await kept()).map(({ shellId, ended }) => ({ fresh: shellId !== first.shellId, ended })))
          .toEqual([{ fresh: true, ended: false }])
      })

      await test.step('Ins Terminal klicken, `exit` tippen, Enter: Feld und Kachel gehen', async () => {
        await expect.poll(bufferText).toContain('fake$')
        await shellStage().click()
        await keys('exit', Key.Enter)
        await expect(shellTile(title)).toHaveCount(0)
      })

      await test.step('Der Hauptprozess hält keine Shell mehr', async () => {
        await expect.poll(kept).toEqual([])
      })
    })
  })
})
