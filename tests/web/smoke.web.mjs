// Rauchtest der Oberfläche im Browser (testing/16): öffnet die Ansichten von `npm run dev:web`
// und prüft, dass sie ohne Fehler in der Konsole erscheinen. Ersetzt E2E nicht.
import { expect, test } from '@playwright/test'

/**
 * Warnungen fremder Bibliotheken, die nichts über Minimap sagen. xterm.js plant Arbeit über
 * `requestIdleCallback`; WebKit hat das nicht, xterm schätzt dann eine Frist und warnt, wenn
 * eine Aufgabe sie überzieht.
 */
const knownWarnings = [/^task queue exceeded allotted deadline by \d+ms$/]

/** Sammelt Fehler und Warnungen der Seite; `expectQuiet` prüft, dass es keine gab. */
function watchConsole(page) {
  const problems = []
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (isProblem(message.type(), message.text())) problems.push(`${message.type()}: ${message.text()}`)
  })
  return { expectQuiet: () => expect(problems).toEqual([]) }
}

/** Fehler und Warnungen zählen, außer den bekannten Warnungen fremder Bibliotheken. */
function isProblem(type, text) {
  if (type === 'warning') return !knownWarnings.some((known) => known.test(text))
  return type === 'error'
}

/** Die Umgebungsansicht lädt nach der Navigation. Erst nach ihrem Einhängen beginnen die Prüfungen. */
async function openEnvironment(page) {
  await page.goto('/')
  await page.getByRole('main', { name: 'Hauptbereich', exact: true }).waitFor({ state: 'visible' })
}

/** Die Maße von Knopf, Menü und Fenster; ohne eines davon scheitert der Test. */
async function measured(toggle, menu, page) {
  const button = await toggle.boundingBox()
  const box = await menu.locator('xpath=..').boundingBox()
  const viewport = page.viewportSize()
  if (!button || !box || !viewport) throw new Error('Knopf, Menü oder Fenstergröße ohne Maße')
  return { button, box, viewport }
}

/** Unter dem Knopf (4px Abstand), oder bei knappem Platz darüber. */
function besideVertically(box, button) {
  const below = Math.abs(box.y - (button.y + button.height + 4)) <= 2
  return below || Math.abs(box.y + box.height - (button.y - 4)) <= 2
}

test('Umgebungsansicht mit Sessions und Explorer', async ({ page }) => {
  const console_ = watchConsole(page)
  await openEnvironment(page)
  await expect(page.getByRole('heading', { name: 'Sessions' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Anmeldung prüfen' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Board aufräumen' })).toBeVisible()
  await expect(page.getByRole('treeitem', { name: 'README.md' })).toBeVisible()
  await page.getByRole('treeitem', { name: 'docs' }).click()
  await expect(page.getByRole('treeitem', { name: 'aufbau.md' })).toBeVisible()
  console_.expectQuiet()
})

test('Startseite ohne Umgebung', async ({ page }) => {
  const console_ = watchConsole(page)
  await page.goto('/?view=start')
  await expect(page.getByText('Zuletzt geöffnet')).toBeVisible()
  await expect(page.getByText('/beispiel/nordlicht')).toBeVisible()
  console_.expectQuiet()
})

test('Alle Sessions wechselt zwischen Karten und Tabelle mit demselben Statusfilter', async ({ page }) => {
  const console_ = watchConsole(page)
  await openEnvironment(page)
  const cards = page.getByRole('button', { name: 'Karten', exact: true })
  const tableButton = page.getByRole('button', { name: 'Tabelle', exact: true })
  await expect(cards).toHaveAttribute('aria-pressed', 'true')

  const running = page.getByRole('button', { name: /3 laufen/ })
  await running.click()
  await tableButton.press('Enter')
  await expect(tableButton).toHaveAttribute('aria-pressed', 'true')
  await expect(tableButton).toBeFocused()
  await expect(running).toHaveAttribute('aria-pressed', 'true')
  const table = page.getByRole('table', { name: 'Alle Sessions' })
  await expect(table.getByRole('columnheader', { name: 'Status' })).toBeVisible()
  const board = table.getByRole('button', { name: 'Board aufräumen', exact: true })
  await expect(board).toBeVisible()
  await expect(table.getByRole('button', { name: 'Anmeldung prüfen', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Neues Terminal' })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(table.getByRole('button', { name: 'Anmeldung prüfen', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await table.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true)
  await expect(board).toBeVisible()
  await board.press('Enter')
  await expect(page.getByRole('group', { name: 'Detailansicht', exact: true })).toBeVisible()
  console_.expectQuiet()
})

test('Detailansicht aus der Übersicht oder Seitenleiste und zurück zum Workspace', async ({ page }) => {
  const console_ = watchConsole(page)
  await openEnvironment(page)
  const detail = page.getByRole('group', { name: 'Detailansicht', exact: true })
  await page.locator('.open-session').filter({ hasText: 'Anmeldung prüfen' }).click()
  await expect(detail.locator('section.field')).toBeVisible()
  await page.getByRole('button', { name: 'Daneben', exact: true }).click()
  const picker = page.getByRole('dialog', { name: 'Daneben öffnen' })
  await picker.getByText('Board aufräumen', { exact: true }).click()
  await picker.getByRole('button', { name: 'Rechts öffnen' }).click()
  const workspace = page.getByRole('group', { name: 'Workspace', exact: true })
  await expect(workspace.locator('section.field')).toHaveCount(2)

  // Seit app-rahmen/70 steht der Session-Baum im Workspace, unter der Liste der Workspaces.
  const workspaceButton = page.locator('#ribbon-workspace')
  const currentLayout = page.locator('#sidebar-panel-workspace li[data-key="workspace:current"]')
  if ((await workspaceButton.getAttribute('aria-current')) !== 'true') await workspaceButton.click()
  const boardSession = page.getByRole('treeitem', { name: /Board aufräumen/ })
  await expect(boardSession).toHaveCSS('margin-bottom', '1px')
  await boardSession.click()
  await expect(detail.locator('section.field')).toBeVisible()
  await expect(workspace).toBeHidden()
  // „Aktuelle Anordnung“ zeigt die behaltene Anordnung wieder.
  await currentLayout.click()
  await expect(workspace.locator('section.field')).toHaveCount(2)
  await expect(detail).toBeHidden()

  await page.locator('#ribbon-explorer').click()
  await page.getByRole('treeitem', { name: 'README.md' }).click()
  await expect(detail.locator('.file-preview')).toBeVisible()
  await expect(workspace).toBeHidden()
  await page.setViewportSize({ width: 900, height: 660 })
  await page.setViewportSize({ width: 1280, height: 800 })
  // Aus Dateien zeigt Workspace seine Anordnung, der Name des Abschnitts Sessions „Alle Sessions“.
  await workspaceButton.click()
  await expect(workspace.locator('section.field')).toHaveCount(2)
  await page.locator('#sidebar-heading-sessions button.heading-link').click()
  await expect(page.getByRole('heading', { name: 'Sessions', exact: true, level: 1 })).toBeVisible()

  await page.locator('.open-session').filter({ hasText: 'Board aufräumen' }).click()
  await expect(detail.locator('section.field')).toBeVisible()
  await expect(workspace).toBeHidden()
  // Über Dateien zurück: Workspace im Ribbon zeigt die behaltene Anordnung.
  await page.locator('#ribbon-explorer').click()
  await workspaceButton.click()
  await expect(workspace.locator('section.field')).toHaveCount(2)
  console_.expectQuiet()
})

test('Board mit Tickets', async ({ page }) => {
  const console_ = watchConsole(page)
  await openEnvironment(page)
  await page.locator('#ribbon-features').click()
  await page.getByText('Wie sich Nutzer anmelden.').click()
  await expect(page.getByRole('button', { name: 'Formular bauen' })).toBeVisible()
  await expect(page.getByText('Fehler bei leerem Namen')).toBeVisible()
  console_.expectQuiet()
})

test('Neue Session ist bedienbar', async ({ page }) => {
  const console_ = watchConsole(page)
  await openEnvironment(page)
  await expect(page.getByRole('button', { name: /^Neue Session/ }).first()).toBeEnabled()
  console_.expectQuiet()
})

test('Statusmenü eines Tickets steht am Knopf, Rückfall erzwungen (user-interface/08)', async ({ page }) => {
  // Playwright-WebKit kennt `anchor-name`; ohne diesen Eingriff liefe der CSS-Weg, nicht der Rückfall.
  await page.addInitScript(() => {
    const css = globalThis.CSS
    const supports = css.supports.bind(css)
    css.supports = (...args) => (/anchor/.test(String(args[0])) ? false : supports(...args))
  })
  const console_ = watchConsole(page)
  await openEnvironment(page)
  await page.locator('#ribbon-features').click()
  await page.getByText('Wie sich Nutzer anmelden.').click()
  await page.getByText('Fehler bei leerem Namen').click()
  const toggle = page.getByRole('button', { name: /Status ändern$/ })
  await expect(toggle).toBeVisible()
  await toggle.click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  expect(await page.evaluate(() => globalThis.CSS.supports('anchor-name', '--a'))).toBe(false)
  const { button, box, viewport } = await measured(toggle, menu, page)
  expect(besideVertically(box, button)).toBe(true)
  // Waagerecht: an der linken Kante des Knopfs, oder bei knappem Platz nach links gerückt, aber im Fenster und am Knopf.
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
  expect(box.x).toBeLessThanOrEqual(button.x + button.width)
  expect(box.x + box.width).toBeGreaterThanOrEqual(button.x)
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  console_.expectQuiet()
})
