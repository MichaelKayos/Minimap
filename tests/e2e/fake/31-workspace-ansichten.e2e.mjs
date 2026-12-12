// Die Anordnungen gehen über den Workspace-Umschalter und dieselben Felder wie im Hauptfenster.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import { host } from '../support/driver.mjs'
import {
  Key,
  e2eRoot,
  expect,
  find,
  findAll,
  inPage,
  keys,
  page,
  restartApp,
  screenshot,
  test,
  waitUntil
} from '../support/harness.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { goTo, project, sidebarTab } from './support/shared.mjs'

const libraryFile = join(e2eRoot, 'profile', 'workspace-library.json')
const original = 'workspace-ursprung.txt'
const second = 'workspace-zweite.txt'
const preset = 'Review-Aufteilung'
const wideView = 'Review breit'
const compactView = 'Review kompakt'
const picker = () => find('.workspace-picker')
const naming = () => find('dialog.workspace-name')
const applying = () => find('dialog.workspace-apply')
const question = () => find('dialog.ask-dialog')
const fields = () => findAll('.arrangement:not(.away) section.field')
const field = (index) => fields().nth(index)
const fileEditor = (index) => find('textarea[aria-label="Text der Datei"]', field(index))
const currentName = () => find('.statusbar .workspace-context')
const keptShells = () => inPage(async () => (await window.minimap.shell.kept()).map(({ shellId }) => shellId))

async function openPicker() {
  const overviewButton = find('button.workspace-options')
  if (await overviewButton.isVisible()) await overviewButton.click()
  else {
    await sidebarTab('sessions').click()
    await find('[data-workspace-side]').click()
  }
  await expect(find('input[type="search"]', picker())).toBeFocused()
}

const row = (name, group) =>
  (group ? picker().getByRole('region', { name: group, exact: true }) : picker())
    .locator('.workspace-row-choice')
    .filter({ has: page().getByText(name, { exact: true }) })

async function chooseLayout(name, group) {
  await openPicker()
  await row(name, group).click()
  await expect(picker()).not.toBeVisible()
}

async function finishName(name) {
  await expect(naming()).toBeVisible()
  await find('input[type="text"]', naming()).fill(name)
  await find('button[type="submit"]', naming()).click()
  await expect(naming()).not.toBeVisible()
}

async function newPreset(name, shape) {
  await openPicker()
  await find('button=Neue Vorlage …', picker()).click()
  await expect(naming()).toBeVisible()
  await find('button=' + shape, naming()).click()
  await shot('vorlage-name')
  await finishName(name)
}

async function saveView(name) {
  await openPicker()
  await find('button=Als Ansicht speichern …', picker()).click()
  await expect(naming()).toBeVisible()
  await shot('ansicht-name')
  await finishName(name)
  await expect(currentName()).toContainText(name)
}

async function openWorkspace() {
  await find('button.open-layout').click()
  await expect(fields().first()).toBeVisible()
}

async function chooseFile(index, name) {
  await find('button.choose-file', field(index)).click()
  const search = find('dialog.file-search')
  await expect(find('input', search)).toBeFocused()
  await find('input', search).fill(name)
  await expect(find('[role="option"]', search).filter({ hasText: name })).toBeVisible()
  await keys(Key.Enter)
  await expect(fileEditor(index)).toBeVisible()
}

async function openShell(index) {
  await find('button.new-terminal-here', field(index)).click()
  await expect(find('.shell-pane', field(index))).toBeVisible()
  await waitUntil(async () => (await keptShells()).length === 1)
  return keptShells()
}

async function chooseSession(index, heading = 'Session wählen') {
  await find('button.choose-session', field(index)).click()
  const dialog = page().getByRole('dialog', { name: heading, exact: true })
  await find('[data-session]*=' + sessionTitles.review, dialog).click()
  await find('.placement button.primary', dialog).click()
  await expect(dialog).not.toBeVisible()
  await expect(find('h1=' + sessionTitles.review, field(index))).toBeVisible()
}

async function confirmAnswer(label) {
  await expect(question()).toBeVisible()
  await question().getByRole('button', { name: label, exact: true }).click()
}

/** Die gezeichneten Kanten der Felder, in Lesereihenfolge. */
const boxes = () =>
  inPage(() =>
    [...document.querySelectorAll('.arrangement:not(.away) section.field')].map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return { x, y, width, height }
    })
  )

async function checkJoinedFields() {
  for (const width of [1280, 1030]) {
    await host.viewport.set(width, 800)
    try {
      await waitUntil(async () => {
        const [left, top, bottom] = await boxes()
        return left && top && bottom && left.x + left.width === top.x && top.y + top.height === bottom.y
      })
    } finally {
      await host.viewport.clear()
    }
  }
}

/** Bilder des Abnahmelaufs getrennt von den Bildern für die README. */
async function shot(name) {
  const directory = process.env.MINIMAP_WORKSPACE_LAYOUT_SHOTS
  if (!directory) return
  await mkdir(directory, { recursive: true })
  for (const width of [1280, 1030]) {
    await host.viewport.set(width, 800)
    const shown = await inPage(async () => {
      const path = document.querySelector('.statusbar span')
      const label = path?.textContent ?? null
      if (path)
        path.textContent = navigator.userAgent.includes('Windows') ? 'C:\\Projekte\\Nordlicht' : '/Projekte/Nordlicht'
      await document.fonts.ready
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      return label
    })
    try {
      await screenshot(join(directory, width + '-' + name + '.png'))
    } finally {
      await host.viewport.clear()
      await inPage((text) => {
        const path = document.querySelector('.statusbar span')
        if (path && text !== null) path.textContent = text
      }, shown)
    }
  }
}

nordlicht(({ openProject, startPage }) => {
  test.beforeEach(async () => {
    await startPage()
    await Promise.all([
      rm(libraryFile, { force: true }),
      writeFile(join(project, original), 'Ursprung'),
      writeFile(join(project, second), 'Zweite Datei')
    ])
    await openProject()
  })

  test.afterAll(async () => {
    await startPage()
    await Promise.all(
      [libraryFile, join(project, original), join(project, second)].map((path) => rm(path, { force: true }))
    )
  })

  test('app-rahmen/61: Vorlage legt feste Plätze an, nimmt Inhalte auf und behält ihre gespeicherte Aufteilung', async () => {
    test.setTimeout(90_000)
    await shot('uebersicht')
    await newPreset(preset, 'Groß links')
    await openPicker()
    await expect(row(preset, 'Anordnungsvorlagen')).toContainText('3 Felder')
    await shot('umschalter')
    await row(preset, 'Anordnungsvorlagen').click()
    await expect(fields()).toHaveCount(3)
    await expect(findAll('.arrangement:not(.away) .empty-pane')).toHaveCount(3)
    await checkJoinedFields()
    await expect(fields().locator('.empty-pane h1')).toHaveText(['Feld 1', 'Feld 2', 'Feld 3'])
    await shot('vorlage-leer')

    await chooseFile(0, original)
    await chooseSession(1)
    const shells = await openShell(2)
    await shot('vorlage-gefuellt')

    // Ein weiterer Start bietet gezieltes Ersetzen oder zusätzliche Felder an. Abbrechen hält alle drei Plätze.
    await host.menu.clickIdOnPage('new-terminal', page())
    const capacity = find('dialog.workspace-capacity')
    await expect(capacity).toBeVisible()
    await shot('kapazitaet')
    await keys(Key.Escape)
    await expect(capacity).not.toBeVisible()
    expect(await keptShells()).toEqual(shells)
    await expect(fields()).toHaveCount(3)

    await field(0).getByRole('button', { name: 'Platz leeren', exact: true }).click()
    await expect(find('.empty-pane', field(0))).toBeVisible()
    await field(0).getByRole('button', { name: 'Feld schließen', exact: true }).click()
    await expect(fields()).toHaveCount(2)

    await chooseLayout(preset, 'Anordnungsvorlagen')
    await expect(applying()).toBeVisible()
    await shot('vorlage-anwenden')
    await applying().locator('input[value="empty"]').check()
    await find('button.primary', applying()).click()
    await confirmAnswer('Entwurf ersetzen')
    await expect(findAll('.arrangement:not(.away) .empty-pane')).toHaveCount(3)
    expect(await keptShells()).toEqual(shells)

    await find('button.new-session-here', field(0)).click()
    await waitUntil(async () =>
      inPage(() =>
        document.querySelector('.start-terminal .xterm-rows')?.textContent?.includes('Vertraust du diesem Ordner?')
      )
    )
    await keys('j')
    await expect(find('.pane:not(.preview) .host', field(0))).toBeVisible()
    await expect(fields()).toHaveCount(3)
    await find('button.choose-terminal', field(1)).click()
    const terminalPicker = page().getByRole('dialog', { name: 'Terminal wählen', exact: true })
    await find('[data-shell="' + shells[0] + '"]', terminalPicker).click()
    await find('.placement button.primary', terminalPicker).click()
    await expect(terminalPicker).not.toBeVisible()
    await expect(find('.shell-pane', field(1))).toBeVisible()
    expect(await keptShells()).toEqual(shells)
  })

  test('app-rahmen/61: Zwei Namen, eigene Teiler und Fokus, dieselbe Shell und eine unabhängige Arbeitsanordnung', async () => {
    test.setTimeout(90_000)
    await newPreset(preset, 'Groß links')
    await openWorkspace()
    await chooseFile(0, original)
    await chooseLayout(preset, 'Anordnungsvorlagen')
    await expect(applying()).toBeVisible()
    await find('button=Inhalte übernehmen', applying()).click()
    await expect(fields()).toHaveCount(3)
    await expect(fileEditor(0)).toHaveValue('Ursprung')
    const shells = await openShell(1)
    const roomy = await boxes()
    await saveView(wideView)
    await saveView(compactView)
    await chooseFile(2, second)

    const divider = find('[role="separator"][aria-orientation="vertical"]', find('.arrangement:not(.away)'))
    await divider.focus()
    await keys(Key.ArrowLeft, Key.ArrowLeft)
    await fileEditor(2).focus()
    const compact = await boxes()
    expect(compact[0].width).toBeLessThan(roomy[0].width)
    await shot('ansicht-gefuellt')

    await chooseLayout(wideView)
    await expect(find('.empty-pane', field(2))).toBeVisible()
    await expect(field(1)).toHaveClass(/\bactive\b/)
    expect(await boxes()).toEqual(roomy)
    expect(await keptShells()).toEqual(shells)
    await chooseLayout('Aktuelle Anordnung')
    await expect(fields()).toHaveCount(1)
    await expect(fileEditor(0)).toHaveValue('Ursprung')
    await chooseLayout(compactView)
    await expect(field(2)).toHaveClass(/\bactive\b/)
    await expect(fileEditor(2)).toHaveValue('Zweite Datei')
    expect(await boxes()).toEqual(compact)
    expect(await keptShells()).toEqual(shells)

    await page().reload()
    await expect(currentName()).toContainText(compactView)
    await openWorkspace()
    await expect(fileEditor(2)).toHaveValue('Zweite Datei')
    expect(await keptShells()).toEqual(shells)

    await restartApp()
    await openProject()
    await expect(currentName()).toContainText(compactView)
    await openWorkspace()
    await expect(fields()).toHaveCount(3)
    await expect(find('.empty-pane', field(1))).toContainText('Gespeichertes Terminal nicht verfügbar')
    await expect(find('button.choose-terminal', field(1))).toBeEnabled()
    await expect(fileEditor(2)).toHaveValue('Zweite Datei')
    expect(await keptShells()).toEqual([])
    await shot('referenz-fehlt')
  })

  test('app-rahmen/61: Abbruch beim zweiten Dateientwurf bewahrt auch den ersten', async () => {
    await newPreset(preset, 'Nebeneinander')
    await chooseLayout(preset, 'Anordnungsvorlagen')
    await chooseFile(0, original)
    await chooseFile(1, second)
    await saveView(wideView)
    await fileEditor(0).fill('Erster Entwurf')
    await fileEditor(1).fill('Zweiter Entwurf')
    await chooseLayout('Aktuelle Anordnung')
    await expect(question()).toContainText(original)
    await confirmAnswer('Verwerfen')
    await expect(question()).toContainText(second)
    await shot('dateischutz')
    await confirmAnswer('Abbrechen')

    await expect(question()).not.toBeVisible()
    await expect(currentName()).toContainText(wideView)
    await expect(fileEditor(0)).toHaveValue('Erster Entwurf')
    await expect(fileEditor(1)).toHaveValue('Zweiter Entwurf')
    await expect(findAll('.arrangement:not(.away) .file-label .dirty')).toHaveCount(2)
    expect(await readFile(join(project, original), 'utf8')).toBe('Ursprung')
    expect(await readFile(join(project, second), 'utf8')).toBe('Zweite Datei')

    await chooseLayout('Aktuelle Anordnung')
    await confirmAnswer('Verwerfen')
    await confirmAnswer('Verwerfen')
    await expect(question()).not.toBeVisible()
  })

  test('app-rahmen/61: Feldmenü, Ziel und gleichmäßige Verteilung sind per Tastatur erreichbar', async () => {
    await openWorkspace()
    await chooseFile(0, original)
    await goTo('splitRight')
    await chooseSession(1, 'In leerem Feld öffnen')
    const source = await field(1).getAttribute('data-pane')
    await find('button.pane-more', field(1)).focus()
    await keys(Key.Enter)
    await find('[data-command="pane-move"]').focus()
    await keys(Key.Enter)
    const move = find('dialog.move-pane-dialog')
    await expect(move).toBeVisible()
    await expect(move.locator('select').first()).toHaveValue('root')
    await shot('feld-verschieben')
    await move.locator('button[type="submit"]').focus()
    await keys(Key.Enter)
    await expect(move).not.toBeVisible()
    await expect(field(0)).toHaveAttribute('data-pane', source ?? '')
    await expect(field(0)).toHaveClass(/\bactive\b/)

    const divider = find('[role="separator"][aria-orientation="vertical"]', find('.arrangement:not(.away)'))
    await expect(divider).toHaveAttribute('aria-controls', 'workspace-pane-' + source)
    await divider.focus()
    await keys(Key.End)
    await expect(divider).not.toHaveAttribute('aria-valuenow', '50')
    await find('button.pane-more', field(0)).focus()
    await keys(Key.Enter)
    await find('[data-command="pane-balance"]').focus()
    await keys(Key.Enter)
    await expect(divider).toHaveAttribute('aria-valuenow', '50')
    await expect(field(0)).toHaveAttribute('data-pane', source ?? '')
  })
})
