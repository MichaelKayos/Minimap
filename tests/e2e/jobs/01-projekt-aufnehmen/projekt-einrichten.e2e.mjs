// Job 01 „Projekt aufnehmen“, Use Case 2 (job.md). Die Ordnerwahl ersetzt der Treiber (`withDialogs`).
// Die Einrichtungs-Session startet das nachgebaute `claude --bg` (tests/fakes/platform.ts); es fragt im
// Startterminal, ob man dem Ordner vertraut.
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, find, inPage, keys, test } from '../../support/harness.mjs'
import { environmentReady, pick, switchToNewWindow, withDialogs } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, folder } from './ausgangslage.mjs'

const freshName = 'Nordwind'
const setupDialog = () => byRole('dialog', 'Projekt einrichten')
const ticket = () => join(folder(freshName), '.scratch', 'erste-schritte', 'issues', '01-einrichtung-pruefen.md')
// ohne Namen: Das Startterminal und die Zeilen von xterm haben keinen zugänglichen Namen.
const startTerminal = () => find('.start-terminal')
// ohne Namen: xterm-Zeilen haben keinen Namen.
const startTerminalText = () => inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')
// ohne Namen: Das Terminal der Session im Vollbild hat keinen zugänglichen Namen.
const sessionTerminal = () => find('.terminal-frame .xterm-screen')

nordlicht(({ start, startPage }) => {
  test.describe('Projekt aufnehmen › Projekt einrichten', () => {
    useStartState({ folders: [freshName], setupOffer: true })

    test('Die Einrichtung legt die Dateien an und startet die Einrichtungs-Session am Ticket „Einrichtung prüfen“', async () => {
      await test.step(`„Ordner öffnen“, den leeren Ordner ${freshName} wählen`, async () => {
        await startPage()
        await withDialogs(async ({ choose }) => {
          await pick(choose, folder(freshName))
          await byRole('button', /^Ordner öffnen/).click()
          await switchToNewWindow([start.window], environmentReady)
        })
        await expect(setupDialog()).toBeVisible()
      })

      await test.step('Der Haken „Danach eine Einrichtungs-Session starten“ ist gesetzt', async () => {
        await expect(byRole('checkbox', 'Danach eine Einrichtungs-Session starten', setupDialog())).toBeChecked()
      })

      await test.step('„Einrichten und Session starten“', async () => {
        await byRole('button', /^Einrichten und Session starten/, setupDialog()).click()
        await expect(setupDialog()).toBeHidden()
      })

      await test.step('Das Startterminal fragt, ob ich dem Ordner vertraue', async () => {
        await expect(startTerminal()).toBeVisible()
        await expect.poll(startTerminalText).toContain('Vertraust du diesem Ordner?')
      })

      await test.step('Mit „j“ bestätigen', async () => {
        await keys('j')
        await expect(sessionTerminal()).toBeVisible()
      })

      await test.step('Die Session zeigt ihr Ticket #01', async () => {
        await expect(byRole('button', /^Ticket #01 aus /)).toBeVisible()
      })

      await test.step('Auf der Platte: .minimap/setup.json, die Session steht am Ticket, die Spalte bleibt', async () => {
        await access(join(folder(freshName), '.minimap', 'setup.json'))
        await expect
          .poll(() => readFile(ticket(), 'utf8'), { message: 'Session fehlt am Ticket „Einrichtung prüfen“' })
          .toMatch(/sessions: \["[^"]+"\]/)
        expect(await readFile(ticket(), 'utf8')).not.toContain('stage:')
      })
    })
  })
})
