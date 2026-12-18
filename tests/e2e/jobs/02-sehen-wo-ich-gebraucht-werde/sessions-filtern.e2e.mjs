// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 6 (job.md). Seitenleiste und Seite Sessions teilen den Filter im
// echten Fenster, Fokus und Tasten gehen durch Electron; die Anzeige „Ohne Gruppierung“ bleibt über einen Neustart
// in settings.json. Zahlen, Wörter, Ordnung und die Tasten des Menüs im Einzelnen prüfen SessionFilterMenu.test.ts,
// SessionOverview.filters.test.ts und session-flat-list.node.test.ts. Übernommen aus 22f, 22h und 22i (testing/58).
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { Key, byRole, e2eRoot, expect, find, keys, page, test, waitUntil } from '../../support/harness.mjs'
import { allSessions, goTo } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, seedTicket, sessionId } from './ausgangslage.mjs'

const sidebar = () => byRole('complementary', 'Seitenleiste')
const main = () => page().getByRole('main')
const filterButton = (name = 'Filtern') => byRole('button', name, sidebar())
const menu = () => byRole('menu', 'Filtern', sidebar())
const chip = () => byRole('button', 'Filter aktiv: braucht dich', sidebar())
const needsYouItem = () => byRole('menuitemcheckbox', 'braucht dich', menu())
const display = (word) => byRole('menuitemradio', word, menu())
const tile = (title) => byRole('button', `Session öffnen: ${title}`, main())
const counter = (word) => byRole('button', new RegExp(`\\d+ ${word}`), byRole('list', 'Sessions je Status'))
const pageLine = () => find('span=Filter aktiv: braucht dich', main())
const row = (title) => byRole('treeitem', new RegExp(`^${title}, `))
const ticketHeading = () => byRole('treeitem', /^Baum, Ticket 01 Ansicht prüfen/)
/** Die gemerkten Anzeigen des Session-Baums je Ordner; im Profil der Tests steht nur Nordlicht. */
const savedGrouping = async () =>
  Object.values(
    JSON.parse(await readFile(join(e2eRoot, 'profile', 'settings.json'), 'utf8').catch(() => '{}'))
      .sessionTreeGrouping ?? {}
  )

/** Wählt eine Anzeige im Menü „Filtern“ und schließt es mit Escape. */
async function chooseDisplay(word) {
  await filterButton().click()
  await display(word).click()
  await expect(display(word)).toHaveAttribute('aria-checked', 'true')
  await keys(Key.Escape)
  await expect(menu()).not.toBeAttached()
}

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Sessions filtern', () => {
    useStartState()

    test('Der Filter der Seitenleiste zeigt auf der Seite Sessions nur, was dich braucht; Seite und Menü heben ihn auf', async () => {
      await test.step('Umgebung öffnen, „Sessions“ im Workspace: wartende und laufende Kachel, kein Filter', async () => {
        await openProject()
        await allSessions()
        await expect(tile(sessionTitles.review)).toBeVisible()
        await expect(tile(sessionTitles.active)).toBeVisible()
        await expect(chip()).not.toBeAttached()
      })

      await test.step('Fokus auf „Filtern“, Pfeil nach unten: das Menü öffnet sich auf „braucht dich“', async () => {
        await filterButton().focus()
        await keys(Key.ArrowDown)
        await expect(filterButton()).toHaveAttribute('aria-expanded', 'true')
        await expect(needsYouItem()).toBeFocused()
      })

      await test.step('Leertaste: „braucht dich“ ist angehakt, das Menü bleibt offen', async () => {
        await keys(Key.Space)
        await expect(needsYouItem()).toHaveAttribute('aria-checked', 'true')
        await expect(menu()).toBeVisible()
      })

      await test.step('Escape: das Menü schließt, der Fokus am Knopf, darunter der Chip „Filter aktiv“', async () => {
        await keys(Key.Escape)
        await expect(menu()).not.toBeAttached()
        await expect(filterButton('Filtern, Filter aktiv')).toBeFocused()
        await expect(chip()).toBeVisible()
      })

      await test.step('Die Seite zeigt nur die wartende Kachel, der Zähler ist gedrückt, darüber „Filter aktiv“', async () => {
        await expect(tile(sessionTitles.review)).toBeVisible()
        await expect(tile(sessionTitles.active)).toBeHidden()
        await expect(counter('braucht dich')).toHaveAttribute('aria-pressed', 'true')
        await expect(pageLine()).toBeVisible()
      })

      await test.step('„Filter löschen“ auf der Seite: Zeile und Chip verschwinden, beide Kacheln stehen da', async () => {
        await byRole('button', 'Filter löschen', main()).click()
        await expect(pageLine()).not.toBeAttached()
        await expect(chip()).not.toBeAttached()
        await expect(tile(sessionTitles.active)).toBeVisible()
        await expect(byRole('heading', 'Sessions', main())).toBeFocused()
      })

      await test.step('Zähler „braucht dich“ anklicken: der Chip steht in der Seitenleiste', async () => {
        await counter('braucht dich').click()
        await expect(chip()).toBeVisible()
      })

      await test.step('„Filtern“ öffnen: „braucht dich“ ist angehakt', async () => {
        await filterButton('Filtern, Filter aktiv').click()
        await expect(needsYouItem()).toHaveAttribute('aria-checked', 'true')
      })

      await test.step('Ende, Enter auf „Filter löschen“: kein Chip, der Zähler ist nicht mehr gedrückt', async () => {
        await keys(Key.End)
        await expect(byRole('menuitem', 'Filter löschen', menu())).toBeFocused()
        await keys(Key.Enter)
        await expect(chip()).not.toBeAttached()
        await expect(counter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
        await expect(tile(sessionTitles.active)).toBeVisible()
      })
    })

    // Abzweig über settings.json und einen Neustart der App.
    test('Ohne Gruppierung stehen die Sessions flach, auch nach einem Neustart', async () => {
      await test.step('Ticket an der laufenden Session, Umgebung öffnen, Gehe zu › Sessions: die Ticketzeile im Baum', async () => {
        await seedTicket(sessionId(2))
        await openProject()
        await goTo('sessions')
        await expect(ticketHeading()).toHaveAttribute('aria-level', '1', { timeout: 20_000 })
      })

      await test.step('„Filtern“ › „Ohne Gruppierung“: keine Ticketzeile mehr, und es ist kein Filter', async () => {
        await chooseDisplay('Ohne Gruppierung')
        await expect(ticketHeading()).not.toBeAttached()
        await expect(filterButton()).toBeVisible()
        await expect(chip()).not.toBeAttached()
      })

      await test.step('Die wartende steht auf Ebene 1, die laufende nennt ihr Ticket „Baum › 01“', async () => {
        await expect(row(sessionTitles.review)).toHaveAttribute('aria-level', '1')
        await expect(row(sessionTitles.active)).toHaveAttribute('aria-label', /Baum › 01/)
      })

      await test.step('settings.json merkt „Ohne Gruppierung“ für den Ordner', async () => {
        await waitUntil(async () => (await savedGrouping()).includes('flat'), {
          timeoutMsg: 'settings.json enthält sessionTreeGrouping „flat“ für den Ordner nicht.'
        })
        expect(await savedGrouping()).toEqual(['flat'])
      })

      await test.step('Minimap neu starten, Umgebung öffnen, Gehe zu › Sessions: weiter flach', async () => {
        await restartAndOpenProject()
        await goTo('sessions')
        await expect(row(sessionTitles.active)).toHaveAttribute('aria-level', '1')
        await expect(ticketHeading()).not.toBeAttached()
      })

      await test.step('„Filtern“ › „Gruppiert“: die Ticketzeile ist zurück, settings.json merkt es', async () => {
        await chooseDisplay('Gruppiert')
        await expect(ticketHeading()).toBeVisible()
        await waitUntil(async () => (await savedGrouping()).includes('grouped'), {
          timeoutMsg: 'settings.json enthält sessionTreeGrouping „grouped“ für den Ordner nicht.'
        })
      })
    })
  })
})
