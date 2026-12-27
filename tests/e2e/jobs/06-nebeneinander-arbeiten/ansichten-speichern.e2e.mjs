// Job 06 „Nebeneinander arbeiten“, Use Case 6 (job.md). Vorlagen und Ansichten stehen in
// `workspace-library.json` im Profil; die Shells sind `tests/e2e/fixtures/fake-shell.cjs`.
import { Key, byRole, expect, find, findAll, inPage, keys, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab, tabNamed } from '../../support/shared.mjs'
import { useStartState, editorIn, keptShells, note, openWorkspace, second } from './ausgangslage.mjs'

const preset = 'Review-Aufteilung'
const wideView = 'Review breit'
const compactView = 'Review kompakt'
const picker = () => byRole('dialog', 'Anordnungen')
// ohne Namen: Die Felder der sichtbaren Anordnung; eine weggelegte trägt nur die Klasse `away`.
const fields = () => findAll('.arrangement:not(.away) section[data-pane]')
const field = (index) => fields().nth(index)
// ohne Namen: Das aktive Feld trägt nur eine Klasse und einen Rahmen, keinen Namen.
const activeField = () => find('.arrangement:not(.away) section.active[data-pane]')
// ohne Namen: Der Name der Anordnung im Umschalter der Seitenleiste steht ohne eigenen Namen da.
const currentName = () => find('#sidebar-panel-workspace .workspace-current')
// ohne Namen: Die Liste der Workspaces hat ihren Namen nur in der Region des Bereichs.
const workspaceList = () => find('#sidebar-panel-workspace')
/** Eine Zeile der Liste der Workspaces nach Titel und Wort („Review breit, offen“). */
const listRow = (name) => byRole('listitem', name, workspaceList())
/** Die Namen der gespeicherten Ansichten, wie der Hauptprozess sie aus `workspace-library.json` liest. */
const savedNames = () =>
  inPage(async () => {
    const read = await window.minimap.app.workspaceLibrary()
    return read.ok ? read.library.views.map(({ name }) => name) : []
  })
/** Ein Workspace-Tab nach seinem Titel, wo er auch steht; „Workspace“ allein steht im Namen nur einmal. */
const workspaceTab = (title) =>
  tabNamed(new RegExp(title === 'Workspace' ? '^Workspace, \\d' : `^${title}, Workspace, `))
// ohne Namen: Das Feld einer Shell hat keinen Namen, nur ihr Terminal.
const shellPane = (within) => find('.shell-pane', within)

/** Die gezeichneten Kanten der Felder, in Lesereihenfolge. */
const boxes = () =>
  inPage(() =>
    // ohne Namen: Gemessen wird in inPage am DOM, dort gibt es kein byRole.
    [...document.querySelectorAll('.arrangement:not(.away) section[data-pane]')].map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }
    })
  )

async function openPicker() {
  const menu = byRole('button', 'Workspace-Menü öffnen')
  if (await menu.isVisible()) await menu.click()
  else {
    // Der Name des Workspace in der Kopfzeile des Bereichs Workspace öffnet den Umschalter.
    await sidebarTab('workspace').click()
    await byRole('button', /^Workspace: .*, wechseln$/).click()
  }
  await expect(byRole('searchbox', 'Anordnungen suchen …', picker())).toBeFocused()
}

const row = (name) =>
  // ohne Namen: Die Zeile einer Anordnung ist ein Knopf ohne eigenen Namen, erkannt an ihrem Text.
  findAll('.workspace-row-choice', picker()).filter({ has: page().getByText(name, { exact: true }) })

async function chooseLayout(name) {
  await openPicker()
  await row(name).click()
  await expect(picker()).toBeHidden()
}

async function nameIt(dialogTitle, name) {
  const dialog = byRole('dialog', dialogTitle)
  await byRole('textbox', 'Name', dialog).fill(name)
  await byRole('button', 'Speichern', dialog).click()
  await expect(dialog).toBeHidden()
}

async function newPreset() {
  await openPicker()
  await byRole('button', 'Neue Vorlage …', picker()).click()
  await byRole('button', 'Groß links', byRole('dialog', 'Neue Anordnungsvorlage')).click()
  await nameIt('Neue Anordnungsvorlage', preset)
}

async function saveView(name) {
  await openPicker()
  await byRole('button', 'Als Ansicht speichern …', picker()).click()
  await nameIt('Als Ansicht speichern', name)
}

async function chooseFile(index, name) {
  await byRole('button', 'Datei wählen', field(index)).click()
  await keys(name)
  await findAll('[role="option"]').filter({ hasText: name }).first().click()
  await expect(byRole('heading', name, field(index))).toBeVisible()
}

async function openShell(index) {
  await byRole('button', 'Neues Terminal', field(index)).click()
  await expect(shellPane(field(index))).toBeVisible()
}

nordlicht(({ openProject, restartAndOpenProject, startPage }) => {
  test.describe('Nebeneinander arbeiten › Anordnung als Vorlage und Ansicht speichern', () => {
    useStartState({ startPage })

    test('Zwei Ansichten stellen Felder, Teiler und aktives Feld wieder her, mit derselben Shell', async () => {
      test.setTimeout(120_000)
      let shells
      let roomy
      let compact

      await test.step('Umgebung Nordlicht öffnen, Vorlage „Groß links“ anlegen', async () => {
        await openProject()
        await newPreset()
        await openPicker()
        await expect(row(preset)).toContainText('3 Felder')
      })

      await test.step('Vorlage wählen', async () => {
        await row(preset).click()
        await expect(findAll('h1=Leeres Feld')).toHaveCount(3)
      })

      await test.step(`„Datei wählen“ im ersten Feld, ${note}`, () => chooseFile(0, note))

      await test.step('„Neues Terminal“ im zweiten Feld', async () => {
        await openShell(1)
        await expect.poll(keptShells).toHaveLength(1)
        shells = await keptShells()
        roomy = await boxes()
      })

      await test.step(`„Als Ansicht speichern …“, ${wideView}`, async () => {
        await saveView(wideView)
        await expect(currentName()).toContainText(wideView)
      })

      await test.step(`„Als Ansicht speichern …“, ${compactView}`, async () => {
        await saveView(compactView)
        await expect(currentName()).toContainText(compactView)
      })

      await test.step(`„Datei wählen“ im dritten Feld, ${second}; Teiler zwei Schritte nach links`, async () => {
        await chooseFile(2, second)
        // ohne Namen: Die sichtbare Anordnung hat keinen Namen; eine weggelegte trägt nur die Klasse `away`.
        const shown = find('.arrangement:not(.away)')
        await find('[role="separator"][aria-orientation="vertical"]', shown).focus()
        await keys(Key.ArrowLeft, Key.ArrowLeft)
        await byRole('heading', second, field(2)).click()
        await expect.poll(async () => (await boxes())[0].width).toBeLessThan(roomy[0].width)
        compact = await boxes()
      })

      await test.step(`${wideView} wählen → wie gespeichert`, async () => {
        await chooseLayout(wideView)
        await expect(byRole('heading', note, field(0))).toBeVisible()
        await expect(byRole('heading', 'Leeres Feld', field(2))).toBeVisible()
        await expect(shellPane(activeField())).toBeVisible()
        expect(await boxes()).toEqual(roomy)
      })

      await test.step(`${compactView} wählen → Datei und Shell sind umgezogen, ihre Felder hier leer`, async () => {
        await chooseLayout(compactView)
        await expect(byRole('heading', second, activeField())).toBeVisible()
        expect(await boxes()).toEqual(compact)
        await expect(byRole('heading', 'Leeres Feld', field(0))).toBeVisible()
        await expect(byRole('heading', 'Leeres Feld', field(1))).toBeVisible()
      })

      await test.step('Shells im Hauptprozess: dieselbe eine', async () => {
        expect(await keptShells()).toEqual(shells)
      })
    })

    /*
     * 1. Umgebung Nordlicht öffnen, Gehe zu › Workspace → der Tab „Workspace“ vorn, ein leeres Feld.
     * 2. „Datei wählen“, notiz.txt; Kontextmenü des Tabs, „Als Workspace speichern …“, „Review breit“ → der Tab heißt so.
     * 3. „Neuer Workspace-Tab“ → „Workspace 2“ vorn, ein leeres Feld; „Review breit“ bleibt in der Leiste.
     * 4. „Datei wählen“, zweite-notiz.md; „Als Ansicht speichern …“, „Review kompakt“ → der Tab heißt so.
     * 5. Klick auf den Tab „Review breit“ → notiz.txt; Klick auf „Review kompakt“ → zweite-notiz.md.
     * 6. Kontextmenü des Tabs „Review breit“, „Tab schließen“ → der Tab ist weg; die Seitenleiste nennt ihn ohne „offen“.
     * 7. „Review breit“ in der Seitenleiste → sein Tab vorn mit notiz.txt; die Bibliothek im Hauptprozess kennt beide.
     */
    test('Zwei Workspaces stehen als eigene Tabs nebeneinander; ein geschlossener öffnet aus der Seitenleiste wieder', async () => {
      test.setTimeout(120_000)

      await test.step('Umgebung Nordlicht öffnen, Gehe zu › Workspace', async () => {
        await openProject()
        await openWorkspace()
        await expect(workspaceTab('Workspace')).toHaveAttribute('aria-selected', 'true')
        await expect(fields()).toHaveCount(1)
      })

      await test.step(`„Datei wählen“, ${note}; „Als Workspace speichern …“ am Tab, ${wideView}`, async () => {
        await chooseFile(0, note)
        await workspaceTab('Workspace').click({ button: 'right' })
        await byRole('menuitem', 'Als Workspace speichern …').click()
        await nameIt('Als Ansicht speichern', wideView)
        await expect(workspaceTab(wideView)).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('„Neuer Workspace-Tab“', async () => {
        await byRole('button', 'Neuer Workspace-Tab').click()
        await expect(workspaceTab('Workspace 2')).toHaveAttribute('aria-selected', 'true')
        await expect(byRole('heading', 'Leeres Feld', field(0))).toBeVisible()
        await expect(workspaceTab(wideView)).toHaveAttribute('aria-selected', 'false')
      })

      await test.step(`„Datei wählen“, ${second}; „Als Ansicht speichern …“, ${compactView}`, async () => {
        await chooseFile(0, second)
        await saveView(compactView)
        await expect(workspaceTab(compactView)).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('Zwischen den Tabs wechseln', async () => {
        await workspaceTab(wideView).click()
        await expect(byRole('heading', note, field(0))).toBeVisible()
        await workspaceTab(compactView).click()
        await expect(byRole('heading', second, field(0))).toBeVisible()
      })

      await test.step(`„Tab schließen“ am Tab ${wideView}`, async () => {
        await workspaceTab(wideView).click({ button: 'right' })
        await byRole('menuitem', 'Tab schließen').click()
        await expect(workspaceTab(wideView)).toHaveCount(0)
        await sidebarTab('workspace').click()
        await expect(listRow(wideView)).toBeVisible()
        await expect(listRow(`${compactView}, offen · 1 Feld`)).toBeVisible()
      })

      await test.step(`${wideView} in der Seitenleiste`, async () => {
        await listRow(wideView).click()
        await expect(workspaceTab(wideView)).toHaveAttribute('aria-selected', 'true')
        await expect(byRole('heading', note, field(0))).toBeVisible()
        await expect(listRow(`${wideView}, offen · 1 Feld`)).toBeVisible()
        expect(await savedNames()).toEqual(expect.arrayContaining([wideView, compactView]))
      })
    })

    test('Eine Ansicht übersteht den Neustart, ihr Terminal steht als Lücke da', async () => {
      test.setTimeout(120_000)

      await test.step('Umgebung Nordlicht öffnen, Vorlage „Groß links“ anlegen und wählen', async () => {
        await openProject()
        await newPreset()
        await chooseLayout(preset)
        await expect(findAll('h1=Leeres Feld')).toHaveCount(3)
      })

      await test.step(`„Datei wählen“ im ersten Feld, ${note}; „Neues Terminal“ im zweiten`, async () => {
        await chooseFile(0, note)
        await openShell(1)
        await expect.poll(keptShells).toHaveLength(1)
      })

      await test.step(`„Als Ansicht speichern …“, ${wideView}`, async () => {
        await saveView(wideView)
        await expect(currentName()).toContainText(wideView)
      })

      await test.step('App neu starten, Nordlicht öffnen', async () => {
        await restartAndOpenProject()
        await expect(currentName()).toContainText(wideView)
      })

      await test.step('„Gehe zu › Workspace“', async () => {
        await openWorkspace()
        await expect(fields()).toHaveCount(3)
        await expect(editorIn(field(0))).toHaveValue('notiz')
      })

      await test.step('Das zweite Feld: „Gespeichertes Terminal nicht verfügbar“, keine Shell im Hauptprozess', async () => {
        await expect(field(1)).toContainText('Gespeichertes Terminal nicht verfügbar')
        await expect(byRole('button', 'Session oder Terminal wählen', field(1))).toBeEnabled()
        expect(await keptShells()).toEqual([])
      })
    })
  })
})
