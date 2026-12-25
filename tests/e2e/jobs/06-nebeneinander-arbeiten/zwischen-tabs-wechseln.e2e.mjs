// Job 06 „Nebeneinander arbeiten“, Use Case 8 (job.md). Zwischen zwei Workspace-Tabs wechseln (app-rahmen/94):
// Terminals in Tabs dahinter laufen weiter, Entwürfe bleiben ohne Rückfrage. Die Starts des nachgebauten
// `claude attach` zählt `attachStarts` (tests/e2e/fixtures/terminal-fixture.cjs schreibt je Start eine Zeile);
// die Shells hält der Hauptprozess (`keptShells`).
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Key, byRole, expect, find, keys, test } from '../../support/harness.mjs'
import { chooseInEntryMenu, menuOf, project, restoreMenus, sidebarTab, tabNamed } from '../../support/shared.mjs'
import { attachStarts } from '../../support/start-state.mjs'
import { primaryKey } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  askDialog,
  editorIn,
  fields,
  fileRow,
  keptShells,
  note,
  openTile,
  received,
  second,
  sessions,
  sessionTerminal,
  terminalInput
} from './ausgangslage.mjs'

/** Die Felder des vorderen Tabs; ein Workspace-Tab dahinter bleibt unsichtbar montiert. */
const shown = () => fields().filter({ visible: true })
/** Der erste, unbenannte Workspace-Tab und der zweite, „Workspace 2“. */
const firstTab = () => tabNamed(/^Workspace, \d+ Feld/)
const secondTab = () => tabNamed(/^Workspace 2, /)
// ohne Namen: Das Feld einer Shell hat keinen Namen, nur ihr Terminal.
const shellPane = (within) => find('.shell-pane', within)
// ohne Namen: Das Zeichen für Ungespeichertes hat keinen eigenen Namen.
const unsavedIn = (field) => find('.file-label .dirty', field)
/** Die Rückfrage zu ungespeicherten Änderungen einer Datei. */
const unsavedQuestion = (name) => byRole('dialog', `„${name}“ hat ungespeicherte Änderungen.`)
const read = (name) => readFile(join(project, name), 'utf8')

async function closeTab(tab) {
  await tab.click({ button: 'right' })
  await byRole('menuitem', 'Tab schließen').click()
}

nordlicht(({ openProject }) => {
  test.describe('Nebeneinander arbeiten › Zwischen Workspace-Tabs wechseln', () => {
    const { runInBackground, attachStarted } = useStartState()
    test.afterEach(() => restoreMenus())

    // Kein neues `attach`: Das nachgebaute `claude attach` zählt seine Starts; die Shell bleibt dieselbe im Hauptprozess.
    test('Terminals in Tabs dahinter laufen weiter: kein neues attach, keine zweite Shell', async () => {
      test.setTimeout(120_000)
      let shells

      await test.step(`Umgebung Nordlicht öffnen, Kachel „${sessions.first.title}“`, async () => {
        await runInBackground({ first: 'wechsel06' })
        await openProject()
        await attachStarted('wechsel06')
        await openTile(sessions.first.title).click()
        await expect(terminalInput()).toBeAttached()
      })

      await test.step('Bereich „Dateien“, Rechtsklick auf README.md, „Rechts daneben öffnen“', async () => {
        await sidebarTab('explorer').click()
        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(shown()).toHaveCount(2)
        await expect(firstTab()).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('„Neuer Workspace-Tab“, „Neues Terminal“ im leeren Feld', async () => {
        await byRole('button', 'Neuer Workspace-Tab').click()
        await expect(secondTab()).toHaveAttribute('aria-selected', 'true')
        await byRole('button', 'Neues Terminal', shown().first()).click()
        await expect(shellPane(shown().first())).toBeVisible()
        await expect.poll(keptShells).toHaveLength(1)
        shells = await keptShells()
      })

      await test.step('Viermal zwischen den beiden Tabs wechseln', async () => {
        for (let round = 0; round < 4; round++) {
          await firstTab().click()
          await expect(sessionTerminal(shown().first())).toBeVisible()
          await secondTab().click()
          await expect(shellPane(shown().first())).toBeVisible()
        }
      })

      // Gingen die Tasten an `claude`, stünde in der Mitschrift unten mehr als „x“ (app-rahmen/98, Entscheidung 25).
      await test.step('Im ersten Tab ins Terminal, Strg+Tab und Strg+Bild auf: der Tab wechselt hin und zurück', async () => {
        await firstTab().click()
        await terminalInput(shown().first()).click()
        await keys(Key.Ctrl, Key.Tab)
        await expect(secondTab()).toHaveAttribute('aria-selected', 'true')
        await keys(Key.Ctrl, Key.PageUp)
        await expect(firstTab()).toHaveAttribute('aria-selected', 'true')
      })

      // Auch Mod+Umschalt+Bild ab geht nicht an `claude`: Die Mitschrift unten hat nur „x“ (app-rahmen/99).
      await test.step('Im Terminal Mod+Umschalt+Bild ab: der erste Tab steht an zweiter Stelle', async () => {
        await terminalInput(shown().first()).click()
        await keys(primaryKey, Key.Shift, Key.PageDown)
        await expect(firstTab()).toHaveAttribute('aria-label', /, Tab 2 von 2$/)
        await expect(firstTab()).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('„Alle Tabs“, „2“ suchen, Enter: „Workspace 2“ steht vorn', async () => {
        await byRole('button', 'Alle Tabs').click()
        await expect(byRole('combobox', 'Tabs suchen')).toBeFocused()
        await keys('2')
        await expect(byRole('option', /^Workspace 2, /)).toHaveAttribute('aria-selected', 'true')
        await keys(Key.Enter)
        await expect(byRole('dialog', 'Alle Tabs')).toHaveCount(0)
        await expect(secondTab()).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('attach startete einmal, die Shell ist dieselbe', async () => {
        expect(await attachStarts('wechsel06')).toBe(1)
        expect(await keptShells()).toEqual(shells)
      })

      await test.step('Zurück im ersten Tab „x“ ins Terminal tippen', async () => {
        await firstTab().click()
        await terminalInput(shown().first()).click()
        await keys('x')
        await expect.poll(() => received('wechsel06')).toBe('x')
        expect(await attachStarts('wechsel06')).toBe(1)
      })

      // Das Feld zieht um, das Terminal mit ihm: kein neues attach, die Eingabe geht weiter an dieselbe Session (app-rahmen/100).
      await test.step('„Weitere Aktionen“ der Session, „In Tab verschieben …“, „Workspace 2“: sie steht dort rechts neben der Shell', async () => {
        await byRole('button', 'Weitere Aktionen', shown().first()).click()
        await byRole('menuitem', 'In Tab verschieben …').click()
        await byRole('menuitem', 'Workspace 2').click()
        await expect(secondTab()).toHaveAttribute('aria-selected', 'true')
        await expect(shown()).toHaveCount(2)
        await expect(shellPane(shown().first())).toBeVisible()
        await expect(sessionTerminal(shown().nth(1))).toBeVisible()
        await expect(firstTab()).toHaveAttribute('aria-label', /^Workspace, 1 Feld,/)
      })

      await test.step('„y“ ins umgezogene Terminal tippen: Mitschrift „xy“, weiter ein Start', async () => {
        await terminalInput(shown().nth(1)).click()
        await keys('y')
        await expect.poll(() => received('wechsel06')).toBe('xy')
        expect(await attachStarts('wechsel06')).toBe(1)
      })
    })

    test('Eine geänderte Markdown-Datei übersteht den Wechsel ohne Rückfrage; erst Schließen des Tabs fragt', async () => {
      test.setTimeout(120_000)
      const markdown = () => shown().first()

      await test.step(`Umgebung Nordlicht öffnen, ${second} und rechts daneben ${note}`, async () => {
        await openProject()
        await sidebarTab('explorer').click()
        await fileRow(second).click()
        await menuOf(fileRow(note))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(shown()).toHaveCount(2)
        await expect(firstTab()).toHaveAttribute('aria-selected', 'true')
      })

      await test.step(`„Quelltext“ in ${second}, „ neu“ ans Ende tippen`, async () => {
        await byRole('button', 'Quelltext', markdown()).click()
        await editorIn(markdown()).click()
        await keys(Key.End, ' neu')
        await expect(editorIn(markdown())).toContainText('zwei neu')
        await expect(unsavedIn(markdown())).toBeVisible()
      })

      await test.step('„Neuer Workspace-Tab“: keine Rückfrage', async () => {
        await byRole('button', 'Neuer Workspace-Tab').click()
        await expect(secondTab()).toHaveAttribute('aria-selected', 'true')
        await expect(shown()).toHaveCount(1)
        await expect(askDialog()).toHaveCount(0)
      })

      await test.step('Zurück auf den ersten Tab: der Entwurf steht unverändert da, ohne Rückfrage', async () => {
        await firstTab().click()
        await expect(shown()).toHaveCount(2)
        await expect(markdown()).toContainText('zwei neu')
        await expect(unsavedIn(markdown())).toBeVisible()
        await expect(askDialog()).toHaveCount(0)
        expect(await read(second)).toBe('zwei')
      })

      await test.step('Wieder „Workspace 2“, am ersten Tab „Tab schließen“: eine Rückfrage, „Abbrechen“', async () => {
        await secondTab().click()
        await expect(secondTab()).toHaveAttribute('aria-selected', 'true')
        await closeTab(firstTab())
        await expect(unsavedQuestion(second)).toBeVisible()
        await byRole('button', 'Abbrechen', unsavedQuestion(second)).click()
        await expect(firstTab()).toBeVisible()
      })

      await test.step('Noch einmal „Tab schließen“, „Verwerfen“: der Tab ist weg, die Datei unverändert', async () => {
        await closeTab(firstTab())
        await byRole('button', 'Verwerfen', unsavedQuestion(second)).click()
        await expect(firstTab()).toHaveCount(0)
        await expect(askDialog()).toHaveCount(0)
        expect(await read(second)).toBe('zwei')
      })
    })
  })
})
