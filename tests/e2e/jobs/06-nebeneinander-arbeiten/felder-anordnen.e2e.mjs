// Job 06 „Nebeneinander arbeiten“, Use Case 3 (job.md). Die Session hängt am nachgebauten `claude attach`
// (tests/e2e/fixtures/terminal-fixture.cjs); Menü und Kontextmenü kommen über den Hauptprozess (`host.*`).
import { Key, byRole, expect, find, inPage, keys, releaseInput, test } from '../../support/harness.mjs'
import { chooseInEntryMenu, goTo, liveText, menuOf, restoreMenus, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  dragAndHold,
  fields,
  fileRow,
  openTile,
  received,
  second,
  sessionTerminal,
  sessions,
  terminalInput,
  zonePreview
} from './ausgangslage.mjs'

const fieldWith = (text) => fields().filter({ hasText: text })
const sessionField = () => fields().filter({ has: sessionTerminal() })
const handle = (field) => find('header[data-pane-handle]', field)
/** Eine Marke am Element des Terminals überlebt nur, wenn es sich nicht neu aufbaut. */
// ohne Namen: Die Marke hängt am Element von xterm, das keinen Namen hat.
const markTerminal = () => inPage(() => (document.querySelector('.pane:not(.preview) .host').dataset.e2e = 'gleich'))
// ohne Namen: Die Marke hängt am Element von xterm, das keinen Namen hat.
const terminalMarked = () => inPage(() => document.querySelector('.pane:not(.preview) .host')?.dataset.e2e === 'gleich')

nordlicht(({ openProject }) => {
  test.describe('Nebeneinander arbeiten › Felder teilen, verschieben und wechseln', () => {
    const { runInBackground, attachStarted } = useStartState()
    test.afterEach(() => restoreMenus())

    test('Drei Felder entstehen über das Menü, die Session wandert mit ihrem Terminal', async () => {
      test.setTimeout(120_000)
      const attachId = 'felder06'
      let items

      await test.step('Umgebung Nordlicht öffnen, Kachel „Startseite entwerfen“ öffnen', async () => {
        await runInBackground({ first: attachId })
        await openProject()
        await sidebarTab('explorer').click()
        await attachStarted(attachId)
        await openTile(sessions.first.title).click()
        await expect(terminalInput()).toBeAttached()
      })

      await test.step('Rechtsklick auf README.md', async () => {
        items = (await menuOf(fileRow('README.md'))).map(([label]) => label)
        expect(items).toEqual(expect.arrayContaining(['Rechts daneben öffnen', 'Darunter öffnen']))
      })

      await test.step('„Rechts daneben öffnen“', async () => {
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(fields()).toHaveCount(2)
        await expect(fileRow('README.md')).toContainText('· im Feld')
      })

      await test.step(`Rechtsklick auf ${second}, „Darunter öffnen“`, async () => {
        await menuOf(fileRow(second))
        await chooseInEntryMenu('Darunter öffnen')
        await expect(fields()).toHaveCount(3)
        await expect(find('[role="separator"][aria-orientation="horizontal"]')).toBeVisible()
      })

      await test.step(`Kopfzeile der Session auf den unteren Rand von ${second} ziehen und halten`, async () => {
        await markTerminal()
        const box = await fieldWith(second).boundingBox()
        await dragAndHold(handle(sessionField()), box.x + box.width / 2, box.y + box.height - 40)
        await expect(zonePreview('bottom')).toContainText('Unten öffnen')
      })

      await test.step('Loslassen', async () => {
        await releaseInput()
        await expect(sessionTerminal(fields().nth(2))).toBeVisible()
        expect(await terminalMarked()).toBe(true)
      })

      await test.step('Gehe zu › Feld oben', async () => {
        await goTo('paneUp')
        await expect.poll(liveText).toBe(`Feld 2 von 3: ${second}`)
      })

      await test.step('Gehe zu › Vergrößern', async () => {
        await goTo('maximize')
        await expect(byRole('button', 'Anordnung wiederherstellen')).toBeVisible()
      })

      await test.step('Esc', async () => {
        await keys(Key.Escape)
        await expect(byRole('button', 'Anordnung wiederherstellen')).toBeHidden()
        await expect(fields()).toHaveCount(3)
      })

      await test.step('Gehe zu › Feld schließen', async () => {
        await goTo('closePane')
        await expect(fields()).toHaveCount(2)
      })

      await test.step('Ins Terminal klicken, „v“ tippen', async () => {
        await terminalInput().click({ force: true })
        await keys('v')
        await expect.poll(() => received(attachId)).toBe('v')
      })
    })
  })
})
