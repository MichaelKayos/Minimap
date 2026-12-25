// Job 11 „Eine Shell nutzen“, Use Case 4 (job.md). `warten` in tests/e2e/fixtures/fake-shell.cjs startet ein
// echtes Kindprogramm; ob eines läuft, sieht der Hauptprozess am echten Prozessbaum (terminal/44, 49).
// Beenden, Schließen und die Ordnerwahl löst der Treiber im Hauptprozess aus (`host.*`).
import { Key, byRole, clickClosingWindow, expect, keys, page, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { projectName } from '../../fixtures/fixtures.mjs'
import {
  environmentReady,
  expectWindows,
  goTo,
  pick,
  project,
  switchFolder,
  switchToNewWindow,
  withDialogs,
  sidebarTab,
  tabNames
} from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, bufferText, newTerminal, other, otherName, shellInput } from './ausgangslage.mjs'

const question = (title) => byRole('alertdialog', title)
const closeQuestion = () => question('Fenster schließen? 1 Terminal wird geschlossen.')

/** Umgebung Nordlicht öffnen, eine Shell starten und darin `warten`. */
async function shellWithProgram(openProject) {
  await openProject()
  // Im Bereich Sessions hieße auch das Plus der Gruppe „Terminals“ so.
  await sidebarTab('explorer').click()
  await newTerminal().click()
  await expect.poll(bufferText).toContain('fake$')
  await expect(shellInput()).toBeFocused()
  await keys('warten', Key.Enter)
}

nordlicht(({ openProject }) => {
  test.describe('Eine Shell nutzen › Laufendes Programm nicht verlieren', () => {
    useStartState({ westlicht: true })

    test('Beenden nennt das Terminal mit laufendem Programm; „Abbrechen“ lässt Fenster und Programm', async () => {
      // Laufen im Beispielprojekt auch Sessions, nennt der Titel davor ihre Zahl (Unit-Tests).
      const quitQuestion = () => question(/1 Terminal wird geschlossen\.$/)

      await test.step('Umgebung Nordlicht öffnen, „Neues Terminal“, `warten`', async () => {
        await shellWithProgram(openProject)
        await expect.poll(bufferText).toContain('WARTEN')
      })

      await test.step('Minimap beenden', async () => {
        await host.quit()
        await expect(quitQuestion()).toBeVisible()
      })

      await test.step('Die Rückfrage hat den Fokus auf „Abbrechen“', async () => {
        await expect(byRole('button', 'Abbrechen Esc', quitQuestion())).toBeFocused()
      })

      await test.step('„Abbrechen“: die Rückfrage geht, das Fenster bleibt', async () => {
        await byRole('button', 'Abbrechen Esc', quitQuestion()).click()
        await expect(quitQuestion()).toHaveCount(0)
        await expectWindows(projectName)
      })

      await test.step('In der Shell Strg+C: das Programm lief noch und endet jetzt', async () => {
        await expect(shellInput()).toBeFocused()
        await keys(Key.Ctrl, 'c')
        await expect.poll(bufferText).toContain('WARTEN ENDE')
      })
    })

    test('Schließen des Fensters fragt; „Abbrechen“ lässt Fenster und Programm', async () => {
      await test.step('Umgebung Nordlicht öffnen, „Neues Terminal“, `warten`', async () => {
        await shellWithProgram(openProject)
        await expect.poll(bufferText).toContain('WARTEN')
      })

      await test.step('Fenster schließen', async () => {
        await host.window.close(projectName)
        await expect(closeQuestion()).toBeVisible()
      })

      await test.step('„Abbrechen“: die Rückfrage geht, das Fenster bleibt', async () => {
        await byRole('button', 'Abbrechen Esc', closeQuestion()).click()
        await expect(closeQuestion()).toHaveCount(0)
        await expectWindows(projectName)
      })

      await test.step('In der Shell Strg+C: das Programm lief noch und endet jetzt', async () => {
        await expect(shellInput()).toBeFocused()
        await keys(Key.Ctrl, 'c')
        await expect.poll(bufferText).toContain('WARTEN ENDE')
      })
    })

    // „Gehe zu › Tab schließen“ ist Mod+W: Das Menü nimmt die Taste und schickt den Befehl ans Fenster (app-rahmen/98).
    test('Mod+W schließt erst den Tab; am letzten fragt es wie das Schließen des Fensters', async () => {
      await test.step('Umgebung Nordlicht öffnen, „Neues Terminal“, `warten`', async () => {
        await shellWithProgram(openProject)
        await expect.poll(bufferText).toContain('WARTEN')
      })

      const tabCount = async () => (await tabNames()).length

      await test.step('„Gehe zu › Neuer Workspace-Tab“, dann Mod+W: nur der neue Tab schließt, ohne Rückfrage', async () => {
        await expect.poll(tabCount).toBe(1)
        await goTo('newTab')
        await expect.poll(tabCount).toBe(2)
        await goTo('closeTab')
        await expect.poll(tabCount).toBe(1)
        await expect(closeQuestion()).toHaveCount(0)
      })

      await test.step('Mod+W am letzten Tab: die Rückfrage des Fensters', async () => {
        await goTo('closeTab')
        await expect(closeQuestion()).toBeVisible()
      })

      await test.step('„Abbrechen“: die Rückfrage geht, das Fenster bleibt', async () => {
        await byRole('button', 'Abbrechen Esc', closeQuestion()).click()
        await expect(closeQuestion()).toHaveCount(0)
        await expectWindows(projectName)
      })

      await test.step('In der Shell Strg+C: das Programm lief noch und endet jetzt', async () => {
        await shellInput().click()
        await keys(Key.Ctrl, 'c')
        await expect.poll(bufferText).toContain('WARTEN ENDE')
      })
    })

    test('Ein Wechsel der Umgebung fragt vor dem Öffnen nur mit laufendem Programm; „Fenster schließen“ öffnet ohne zweite Frage', async () => {
      await withDialogs(async ({ choose, message }) => {
        let first
        let westlicht

        await test.step('Umgebung Nordlicht öffnen, „Neues Terminal“, `warten`', async () => {
          await shellWithProgram(openProject)
          first = page()
          await expect.poll(bufferText).toContain('WARTEN')
        })

        await test.step('Datei › Ordner öffnen …, Westlicht wählen', async () => {
          await pick(choose, other)
          await switchFolder().click()
          await expect(closeQuestion()).toBeVisible()
        })

        await test.step('Noch ist kein zweites Fenster offen', async () => {
          await expectWindows(projectName)
          expect(page()).toBe(first)
        })

        await test.step('„Abbrechen“: die Tastatur ist wieder in der Shell, nichts öffnet sich', async () => {
          await byRole('button', 'Abbrechen Esc', closeQuestion()).click()
          await expect(shellInput()).toBeFocused()
          await expectWindows(projectName)
        })

        await test.step('Noch einmal Westlicht wählen', async () => {
          await switchFolder().click()
          await expect(closeQuestion()).toBeVisible()
        })

        await test.step('„Fenster schließen“: Westlicht öffnet, Nordlicht schließt', async () => {
          await clickClosingWindow(byRole('button', 'Fenster schließen', closeQuestion()))
          westlicht = await switchToNewWindow([first], environmentReady)
          await expectWindows(otherName)
          expect(first.isClosed()).toBe(true)
          // Keine zweite Frage, auch keine des Systems.
          expect(await message.calls()).toEqual([])
        })

        await test.step('In Westlicht „Neues Terminal“, ohne Programm', async () => {
          await sidebarTab('explorer').click()
          await newTerminal().click()
          await expect.poll(bufferText).toContain('fake$')
        })

        await test.step('Datei › Ordner öffnen …, Nordlicht wählen: ohne Rückfrage', async () => {
          await pick(choose, project)
          await host.menu.click(['Datei', 'Ordner öffnen …'], { window: otherName })
          await switchToNewWindow([first, westlicht], environmentReady)
          await expectWindows(projectName)
          // Auch keine Frage des Systems.
          expect(await message.calls()).toEqual([])
        })
      })
    })
  })
})
