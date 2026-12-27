// Der statische Build der Clickdummy-Werkbank (user-interface/16, 17): der Pilot, die Übersicht der Tastenkürzel unter
// .scratch/hotkeys-anzeigen/prototype/uebersicht/, als eine Datei, geöffnet über file:/// ohne Server. `npm run test:web`
// baut ihn vorher (`npm run clickdummy:build -- hotkeys-anzeigen/uebersicht --app`); einzeln erst bauen, dann
// `npx playwright test --config tests/web/playwright.config.mjs clickdummy-static`.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, test } from '@playwright/test'

const file = join(import.meta.dirname, '../../.scratch/hotkeys-anzeigen/prototype/uebersicht/dist/clickdummy.html')
const address = (hash) => `${pathToFileURL(file).href}${hash}`

/** Fehler der Seite, Fehler und Warnungen der Konsole und jede Anfrage, die nicht ankam (etwa eine fehlende Datei). */
function watchPage(page) {
  const problems = []
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(`${message.type()}: ${message.text()}`)
  })
  page.on('requestfailed', (request) => problems.push(`requestfailed: ${request.url().slice(0, 120)}`))
  return { expectQuiet: () => expect(problems).toEqual([]) }
}

const overview = (page) => page.getByRole('dialog', { name: 'Tastenkürzel' })

test.beforeAll(() => {
  if (!existsSync(file))
    throw new Error('Kein statischer Build: erst npm run clickdummy:build -- hotkeys-anzeigen/uebersicht --app')
})

test('öffnet die echte Übersicht über file:/// im Fenster einer Umgebung, mit den Schriften der App', async ({
  page
}) => {
  const watch = watchPage(page)
  await page.goto(address('#offen'))
  await expect(overview(page)).toBeVisible()
  await expect(overview(page).getByRole('textbox', { name: 'Kürzel suchen' })).toBeFocused()
  // macOS ist die Vorgabe des Pilots: Cmd statt Ctrl.
  await expect(overview(page).getByText('Cmd+K', { exact: true })).toBeVisible()
  // Dahinter das Fenster der Umgebung aus den Beispieldaten von tests/web/.
  await expect(page.getByText('Nordlicht').first()).toBeAttached()
  // Die Schriften liegen als data:-Adresse in der Datei; jede lädt, keine fehlt.
  const fonts = await page.evaluate(async () => {
    const families = ['16px Inter', '16px "Source Serif 4"', '16px "JetBrains Mono"']
    return Promise.all(families.map(async (family) => (await globalThis.document.fonts.load(family)).length))
  })
  expect(fonts.every((loaded) => loaded > 0)).toBe(true)
  watch.expectQuiet()
})

test('zeigt Filter und Treffer aus dem Hash, unter Windows mit Ctrl und dem Abschnitt Terminal', async ({ page }) => {
  const watch = watchPage(page)
  await page.goto(address('#filter&host=win32'))
  await expect(overview(page).getByRole('textbox', { name: 'Kürzel suchen' })).toHaveValue('shift')
  await expect(overview(page).getByText('Ctrl+Shift+R', { exact: true })).toBeVisible()
  await expect(overview(page).getByRole('heading', { name: 'Terminal' })).toBeVisible()

  // Eine andere Sprache gilt erst nach dem Laden; darum eine frische Seite statt eines neuen Hashs.
  await page.goto('about:blank')
  await page.goto(address('#keine-treffer&lang=en'))
  await expect(
    page.getByRole('dialog', { name: 'Keyboard shortcuts' }).getByText('No shortcuts for “zzz”')
  ).toBeVisible()
  watch.expectQuiet()
})

test('öffnet die Übersicht mit `?` im Fenster und schreibt den Zustand in den Hash, Esc schließt', async ({ page }) => {
  const watch = watchPage(page)
  await page.goto(address('#fenster&panel'))
  await expect(page.getByRole('complementary', { name: 'Prototyp' })).toBeVisible()
  await expect(overview(page)).toHaveCount(0)
  await page.keyboard.press('?')
  await expect(overview(page)).toBeVisible()
  await expect(page).toHaveURL(/#offen&panel$/)
  await page.keyboard.press('Escape')
  await expect(overview(page)).toHaveCount(0)
  await expect(page).toHaveURL(/#fenster&panel$/)
  watch.expectQuiet()
})

test('schaltet die Übersicht mit der Taste des Menüs um: Cmd+/ unter macOS, F1 unter Linux', async ({ page }) => {
  const watch = watchPage(page)
  await page.goto(address('#fenster'))
  await expect(page.getByText('Nordlicht').first()).toBeVisible()
  await page.keyboard.press('Meta+Slash')
  await expect(overview(page)).toBeVisible()
  await page.keyboard.press('Meta+Slash')
  await expect(overview(page)).toHaveCount(0)

  await page.goto('about:blank')
  await page.goto(address('#fenster&host=linux'))
  await expect(page.getByText('Nordlicht').first()).toBeVisible()
  await page.keyboard.press('F1')
  await expect(overview(page)).toBeVisible()
  await expect(page).toHaveURL(/#offen&host=linux$/)
  watch.expectQuiet()
})

test('lädt mit dem Randfall „Startseite“ das Fenster ohne Umgebung neu, die Übersicht ohne Raster', async ({
  page
}) => {
  const watch = watchPage(page)
  await page.goto(address('#offen&panel'))
  await expect(overview(page).getByRole('heading', { name: 'Raster' })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Fenster der Startseite' }).check()
  await expect(page).toHaveURL(/#offen&startseite&panel$/)
  await expect(overview(page)).toBeVisible()
  await expect(overview(page).getByRole('heading', { name: 'Raster' })).toHaveCount(0)
  watch.expectQuiet()
})
