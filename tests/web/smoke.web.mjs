// Rauchtest der Oberfläche im Browser (technik/85): öffnet die Ansichten von `npm run dev:web`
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
    if (message.type() === 'warning' && knownWarnings.some((known) => known.test(message.text()))) return
    if (message.type() === 'error' || message.type() === 'warning')
      problems.push(`${message.type()}: ${message.text()}`)
  })
  return { expectQuiet: () => expect(problems).toEqual([]) }
}

test('Umgebungsansicht mit Sessions und Explorer', async ({ page }) => {
  const console_ = watchConsole(page)
  await page.goto('/')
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

test('Board mit Tickets', async ({ page }) => {
  const console_ = watchConsole(page)
  await page.goto('/')
  await page.getByRole('tab', { name: 'Sessions' }).click()
  await page.getByRole('button', { name: 'Feature Backlog' }).click()
  await page.getByText('Wie sich Nutzer anmelden.').click()
  await expect(page.getByRole('button', { name: 'Formular bauen' })).toBeVisible()
  await expect(page.getByText('Fehler bei leerem Namen')).toBeVisible()
  console_.expectQuiet()
})

test('Neue Session ist bedienbar', async ({ page }) => {
  const console_ = watchConsole(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Neue Session/ }).first()).toBeEnabled()
  console_.expectQuiet()
})

test('Statusmenü eines Tickets steht am Knopf, Rückfall erzwungen (technik/145)', async ({ page }) => {
  // Playwright-WebKit kennt `anchor-name`; ohne diesen Eingriff liefe der CSS-Weg, nicht der Rückfall.
  await page.addInitScript(() => {
    const css = globalThis.CSS
    const supports = css.supports.bind(css)
    css.supports = (...args) => (/anchor/.test(String(args[0])) ? false : supports(...args))
  })
  const console_ = watchConsole(page)
  await page.goto('/')
  await page.getByRole('tab', { name: 'Sessions' }).click()
  await page.getByRole('button', { name: 'Feature Backlog' }).click()
  await page.getByText('Wie sich Nutzer anmelden.').click()
  await page.getByText('Fehler bei leerem Namen').click()
  const toggle = page.getByRole('button', { name: /Status ändern$/ })
  await expect(toggle).toBeVisible()
  await toggle.click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  expect(await page.evaluate(() => globalThis.CSS.supports('anchor-name', '--a'))).toBe(false)
  const button = await toggle.boundingBox()
  const box = await menu.locator('xpath=..').boundingBox()
  const viewport = page.viewportSize()
  if (!button || !box || !viewport) throw new Error('Knopf, Menü oder Fenstergröße ohne Maße')
  // Unter dem Knopf (4px Abstand), oder bei knappem Platz darüber.
  const below = Math.abs(box.y - (button.y + button.height + 4)) <= 2
  const above = Math.abs(box.y + box.height - (button.y - 4)) <= 2
  expect(below || above).toBe(true)
  // Waagerecht: an der linken Kante des Knopfs, oder bei knappem Platz nach links gerückt, aber im Fenster und am Knopf.
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
  expect(box.x).toBeLessThanOrEqual(button.x + button.width)
  expect(box.x + box.width).toBeGreaterThanOrEqual(button.x)
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  console_.expectQuiet()
})
