// Job 06 „Nebeneinander arbeiten“, Use Case 7 (job.md). Kachel und Explorer öffnen im losen Tab
// (app-rahmen/92). „Startseite entwerfen“ läuft im Hintergrund am nachgebauten `claude attach`
// (tests/e2e/fixtures/terminal-fixture.cjs), „Navigation abstimmen“ öffnet als Leseansicht. Sie wartet auf eine
// Antwort, darum nennt ihr Tab „braucht dich“ (app-rahmen/97).
import { expect, find, test } from '../../support/harness.mjs'
import {
  backToGrid,
  chooseInEntryMenu,
  menuOf,
  restoreMenus,
  sidebarTab,
  tabNamed,
  tabNames
} from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  editorIn,
  fields,
  fileRow,
  gridHeading,
  note,
  openTile,
  second,
  sessions,
  terminalInput
} from './ausgangslage.mjs'

// ohne Namen: Die Leseansicht hat keinen eigenen Namen.
const reading = () => find('.reading')
/** Die Felder des vorderen Tabs; der Workspace-Tab bleibt hinter dem losen Tab unsichtbar montiert. */
const shown = () => fields().filter({ visible: true })

nordlicht(({ openProject }) => {
  test.describe('Nebeneinander arbeiten › Im losen Tab nachsehen', () => {
    const { runInBackground, attachStarted } = useStartState()
    test.afterEach(() => restoreMenus())

    test('Kachel und Explorer ersetzen den Inhalt des losen Tabs, der Workspace-Tab bleibt stehen', async () => {
      test.setTimeout(120_000)

      await test.step(`Umgebung Nordlicht öffnen, Kachel „${sessions.first.title}“`, async () => {
        await runInBackground({ first: 'lose06' })
        await openProject()
        await attachStarted('lose06')
        await openTile(sessions.first.title).click()
        await expect(terminalInput()).toBeAttached()
        await expect.poll(tabNames).toEqual([`${sessions.first.title}, loser Tab, Tab 1 von 1`])
      })

      await test.step(`Zurück zu den Sessions, Kachel „${sessions.second.title}“`, async () => {
        await backToGrid()
        await expect(gridHeading()).toBeVisible()
        await openTile(sessions.second.title).click()
        await expect(reading()).toBeVisible()
        // Die zweite Kachel ersetzt die erste: weiter ein loser Tab, mit Punkt und Wort, weil die Session dich braucht.
        await expect.poll(tabNames).toEqual([`${sessions.second.title}, loser Tab, braucht dich, Tab 1 von 1`])
        await expect(tabNamed(`${sessions.second.title}, loser Tab, braucht dich, Tab 1 von 1`)).toContainText(
          'braucht dich'
        )
      })

      await test.step('Bereich „Dateien“ im Ribbon, Rechtsklick auf README.md, „Rechts daneben öffnen“', async () => {
        await sidebarTab('explorer').click()
        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(shown()).toHaveCount(2)
        // Teilen macht den losen Tab zum Workspace-Tab.
        await expect.poll(tabNames).toEqual(['Workspace, 2 Felder, braucht dich, Tab 1 von 1'])
      })

      await test.step(`${note} im Explorer anklicken`, async () => {
        await fileRow(note).click()
        await expect(editorIn(shown().first())).toHaveValue('notiz')
        await expect(shown()).toHaveCount(1)
        await expect
          .poll(tabNames)
          .toEqual(['Workspace, 2 Felder, braucht dich, Tab 1 von 2', `${note}, loser Tab, Tab 2 von 2`])
      })

      await test.step(`${second} im Explorer anklicken`, async () => {
        await fileRow(second).click()
        await expect(shown().first()).toContainText(second)
        await expect
          .poll(tabNames)
          .toEqual(['Workspace, 2 Felder, braucht dich, Tab 1 von 2', `${second}, loser Tab, Tab 2 von 2`])
      })

      await test.step('Workspace-Tab anklicken: Session und README.md wie zuvor', async () => {
        await tabNamed('Workspace, 2 Felder, braucht dich, Tab 1 von 2').click()
        await expect(shown()).toHaveCount(2)
        await expect(tabNamed('Workspace, 2 Felder, braucht dich, Tab 1 von 2')).toHaveAttribute(
          'aria-selected',
          'true'
        )
        await expect(reading()).toBeVisible()
        await expect(shown().nth(1)).toContainText('README.md')
      })
    })
  })
})
