// Job 06 „Nebeneinander arbeiten“, Use Case 2 (job.md). Die Sessions hängen am nachgebauten `claude attach`
// (tests/e2e/fixtures/terminal-fixture.cjs), die Shells sind `tests/e2e/fixtures/fake-shell.cjs`.
import { Key, byRole, expect, find, findAll, keys, page, releaseInput, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { backToGrid, goTo, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  activeField,
  useStartState,
  closeField,
  dragToEdge,
  fields,
  fileRow,
  gridHeading,
  keptShells,
  openTile,
  received,
  sessions,
  terminalInput,
  zonePreview
} from './ausgangslage.mjs'

const popup = () => byRole('dialog', 'Daneben öffnen')
const card = (id) => find(`[data-session="${id}"]`, popup())
const newCard = (what) => find(`[data-new="${what}"]`, popup())
const beside = (field) => byRole('button', 'Daneben', field)
// ohne Namen: Das Feld einer Shell hat keinen Namen, nur ihr Terminal.
const shellPane = (within) => find('.shell-pane', within)

nordlicht(({ openProject }) => {
  test.describe('Nebeneinander arbeiten › Session oder Terminal daneben öffnen', () => {
    const { runInBackground, attachStarted } = useStartState()

    test('Die zweite Session läuft im Feld daneben und bekommt die Tastatur', async () => {
      test.setTimeout(120_000)
      const first = 'daneben06a'
      const second = 'daneben06b'

      await test.step('Umgebung Nordlicht öffnen, Kachel „Startseite entwerfen“ öffnen', async () => {
        await runInBackground({ first, second })
        await openProject()
        await attachStarted(first)
        await openTile(sessions.first.title).click()
        await expect(terminalInput()).toBeAttached()
      })

      await test.step('„Daneben“', async () => {
        await beside(fields().first()).click()
        await expect(card(sessions.first.id)).toHaveAttribute('aria-disabled', 'true')
      })

      await test.step('Karte „Navigation abstimmen“ an den rechten Rand ziehen und halten', async () => {
        await dragToEdge(card(sessions.second.id), 'right')
        await expect(popup()).toBeHidden()
        await expect(zonePreview('right')).toContainText('Rechts öffnen')
      })

      await test.step('Loslassen', async () => {
        await releaseInput()
        await expect(fields()).toHaveCount(2)
        await expect(terminalInput(fields().nth(1))).toBeFocused()
      })

      await test.step('„x“ tippen', async () => {
        await attachStarted(second)
        await keys('x')
        await expect.poll(() => received(second)).toBe('x')
      })

      await test.step('✕ am rechten Feld', async () => {
        await closeField(fields().nth(1)).click()
        await expect(fields()).toHaveCount(1)
      })

      await test.step('Zurück zum Raster', async () => {
        await backToGrid()
        const tile = findAll('article').filter({ has: openTile(sessions.second.title) })
        // ohne Namen: Die Fläche des Terminals in der Kachel hat keinen zugänglichen Namen.
        await expect(find('.live', tile)).toBeVisible()
      })

      await test.step('Mitschriften: die erste Session hat nichts, die zweite genau „x“', async () => {
        expect([await received(first), await received(second)]).toEqual(['', 'x'])
      })
    })

    test('Ein Terminal daneben läuft ohne zweiten Prozess, ein neues kommt darunter', async () => {
      test.setTimeout(120_000)
      let shell

      await test.step('Umgebung Nordlicht öffnen, Neues Terminal', async () => {
        await openProject()
        await sidebarTab('explorer').click()
        await host.menu.clickIdOnPage('new-terminal', page())
        await expect.poll(keptShells).toHaveLength(1)
        ;[shell] = await keptShells()
      })

      await test.step('Feld schließen', async () => {
        // Die Shell stand allein im losen Tab (app-rahmen/92): Schließen führt ihn ins Raster zurück.
        await goTo('closePane')
        await expect(gridHeading()).toBeVisible()
        expect(await keptShells()).toEqual([shell])
      })

      await test.step('README.md anklicken', async () => {
        await fileRow('README.md').click()
        await expect(fields().first()).toContainText('README.md')
      })

      await test.step('„Daneben“', async () => {
        await beside(fields().first()).click()
        await expect(newCard('shell')).toHaveAttribute('aria-disabled', 'false')
        await expect(find(`[data-shell="${shell}"]`, popup())).toHaveAttribute('aria-disabled', 'false')
      })

      await test.step('Die Shell wählen, „Rechts öffnen“', async () => {
        await find(`[data-shell="${shell}"]`, popup()).click()
        await byRole('button', 'Rechts öffnen', popup()).click()
        await expect(shellPane(activeField())).toBeVisible()
      })

      await test.step('Shells im Hauptprozess: dieselbe eine', async () => {
        expect(await keptShells()).toEqual([shell])
      })

      await test.step('„Daneben“ an der Shell, „Neues Terminal“ wählen, ↓', async () => {
        // Im halb so breiten Feld der Markdown-Datei steckt „Daneben“ im Menü des Feldes (dateien/38).
        await beside(activeField()).click()
        await newCard('shell').click()
        await keys(Key.ArrowDown)
        await expect(fields()).toHaveCount(3)
        await expect(shellPane(activeField())).toBeVisible()
      })

      await test.step('Shells im Hauptprozess: zwei, die erste dieselbe', async () => {
        await expect.poll(keptShells).toHaveLength(2)
        expect((await keptShells())[0]).toBe(shell)
      })
    })
  })
})
