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
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`${message.type()}: ${message.text()}`)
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
  await expect(page.getByText('Formular bauen')).toBeVisible()
  await expect(page.getByText('Fehler bei leerem Namen')).toBeVisible()
  console_.expectQuiet()
})

test('Neue Session ist bedienbar', async ({ page }) => {
  const console_ = watchConsole(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Neue Session/ }).first()).toBeEnabled()
  console_.expectQuiet()
})
