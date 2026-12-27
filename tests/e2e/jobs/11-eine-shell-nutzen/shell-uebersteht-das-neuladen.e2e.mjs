// Job 11 „Eine Shell nutzen“, Use Case 3 (job.md). Die Shell ist tests/e2e/fixtures/fake-shell.cjs: `ticken`
// schreibt alle 100 ms `tick n` wie ein Dev-Server, `warten` startet ein echtes Kindprogramm. Die Shell
// gehört dem Hauptprozess und läuft durch das Neuladen der Seite weiter (terminal/48).
import { Key, byRole, expect, inPage, keys, page, test } from '../../support/harness.mjs'
import { backToGrid, sidebarTab, tabNames } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  bufferText,
  kept,
  newTerminal,
  shellInput,
  shellPane,
  shellStage,
  shellTile
} from './ausgangslage.mjs'

const name = 'Build für alle Pakete mit ausführlichen Protokollen und allen Prüfungen des aktuellen Projekts'

/** Die Nummern der Zeilen `tick n` im Puffer. */
const ticks = async () => [...(await bufferText()).matchAll(/tick (\d+)/g)].map((match) => Number(match[1]))

/** Wie der lange Name auf der Kachel steht: gekürzt, vor „Terminal umbenennen“ und ✕ in einer Reihe. */
const tileHeading = () =>
  inPage((label) => {
    // ohne Namen: Lage und Kürzung lesen sich nur aus dem gezeichneten Fenster.
    const title = document.querySelector(`.raster button[aria-label="${label}"]`)
    // ohne Namen: Gemessen wird in inPage am DOM, dort gibt es kein byRole.
    const heading = title?.closest('.heading')
    const rename = heading?.querySelector('button[aria-label="Terminal umbenennen"]')?.getBoundingClientRect()
    const close = heading?.querySelector('button[aria-label="Terminal schließen"]')?.getBoundingClientRect()
    if (!title || !rename || !close) return undefined
    return {
      truncated: title.scrollWidth > title.clientWidth,
      beforeButtons: title.getBoundingClientRect().right <= rename.left && rename.left < close.left,
      oneRow: rename.top === close.top
    }
  }, `Terminal öffnen: ${name}`)

nordlicht(({ openProject }) => {
  test.describe('Eine Shell nutzen › Shell übersteht das Neuladen', () => {
    useStartState()

    test('Die benannte Shell läuft durch das Neuladen weiter, ohne Rückfrage und ohne Lücke in der Ausgabe', async () => {
      let shellId
      let before

      await test.step('Umgebung Nordlicht öffnen, „Neues Terminal“', async () => {
        await openProject()
        // Im Bereich Sessions hieße auch das Plus der Gruppe „Terminals“ so.
        await sidebarTab('explorer').click()
        await newTerminal().click()
        await expect.poll(bufferText).toContain('fake$')
        await expect(shellInput()).toBeFocused()
      })

      await test.step('„Weitere Aktionen“ › „Terminal umbenennen“', async () => {
        await byRole('button', 'Weitere Aktionen', shellPane()).click()
        await byRole('menuitem', 'Terminal umbenennen').click()
        await expect(byRole('textbox', 'Terminalname')).toBeFocused()
      })

      await test.step('Langen Namen eintragen, „Umbenennen“', async () => {
        await byRole('textbox', 'Terminalname').fill(name)
        await byRole('button', 'Umbenennen Enter').click()
        await expect(byRole('heading', name)).toBeVisible()
      })

      await test.step('`warten` und `ticken` starten: ein Kindprogramm und eine Zeile alle 100 ms', async () => {
        await shellStage().click()
        await keys('warten', Key.Enter)
        await keys('ticken', Key.Enter)
        await expect.poll(async () => (await ticks()).length).toBeGreaterThanOrEqual(3)
        before = Math.max(...(await ticks()))
        ;[{ shellId }] = await kept()
      })

      await test.step('Neu laden: das Terminal steht wieder vorn im losen Tab, mit seinem Namen', async () => {
        await page().reload()
        // Die Tabs kommen wieder, wie sie waren (app-rahmen/95); die Shell gehört weiter dem Fenster.
        await expect(byRole('heading', name, shellPane())).toBeVisible()
        await expect.poll(tabNames).toEqual([`${name}, loser Tab, Tab 1 von 1`])
      })

      await test.step('Die Ausgabe von vorher steht da, das Programm schreibt weiter, nichts fehlt dazwischen', async () => {
        await expect
          .poll(async () => {
            const seen = await ticks()
            const gapless = seen.every((tick, at) => tick === (seen[0] ?? 0) + at)
            return gapless && Math.max(...seen) > before + 5
          })
          .toBe(true)
      })

      await test.step('Das Neuladen fragte nicht nach dem laufenden Programm', async () => {
        await expect(byRole('alertdialog', /Terminal/)).toHaveCount(0)
      })

      await test.step('Zurück zum Raster: die Kachel trägt den Namen', async () => {
        await backToGrid()
        await expect(shellTile(name)).toBeVisible()
      })

      await test.step('Der lange Name steht gekürzt vor seinen Knöpfen', async () => {
        await expect.poll(tileHeading).toEqual({ truncated: true, beforeButtons: true, oneRow: true })
      })

      await test.step('Kachel öffnen', async () => {
        await shellTile(name).click()
        await expect(shellInput()).toBeFocused()
      })

      await test.step('Strg+C beendet das Kindprogramm von `warten`', async () => {
        // Die Shell meldet das Ende erst, wenn der Kindprozess wirklich geschlossen ist; `ticken` läuft weiter.
        await keys(Key.Ctrl, 'c')
        await expect.poll(bufferText).toContain('WARTEN ENDE')
      })

      await test.step('Noch einmal Strg+C hält `ticken` an', async () => {
        await keys(Key.Ctrl, 'c')
        await expect.poll(bufferText).toMatch(/WARTEN ENDE[\s\S]*TICKEN ENDE/)
      })

      await test.step('Zurück zum Raster, „Neues Terminal“: die alte Shell bleibt, die neue hat eine eigene Nummer', async () => {
        await backToGrid()
        await newTerminal().click()
        await expect
          .poll(async () => (await kept()).map(({ shellId }) => shellId))
          .toEqual([shellId, expect.stringMatching(/^[0-9a-z]+-1$/)])
        // Das Aufräumen schickt ^C an jede Shell: Träfe es eine, die noch startet, endete sie vor ihrer ersten Ausgabe,
        // und die App meldete „Terminal-Start gescheitert“ (testarchitektur/98).
        await expect.poll(bufferText).toContain('fake$')
        await expect.poll(bufferText).not.toContain('TICKEN ENDE')
      })
    })
  })
})
