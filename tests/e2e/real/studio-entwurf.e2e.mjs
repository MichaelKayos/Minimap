// IR-04: Ein neueres Dateiformat lehnt das Sichern auch im echten Hauptprozess ab.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot, expect, inPage, page, test } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { closeProject, openProject, projectFolder, showStartPage } from '../support/project-window.mjs'
import { registerSources, startDevServer, startListeners } from '../support/source-fixtures.mjs'

const file = join(e2eRoot, 'profile', 'browser-tabs.json')
const text = 'Nicht verlieren'
const field = () => page().locator('[data-note-editor] textarea')
const dialog = () => page().locator('.studio-draft-leave')

async function showDraft() {
  const studio = page().locator('#ribbon-studio')
  await expect(studio).toBeVisible()
  // Beim Wiederöffnen kann Studio schon gewählt sein. Ein weiterer Klick klappt die Liste zu.
  if (
    (await studio.getAttribute('aria-current')) !== 'true' ||
    !(await page().locator('#environment-explorer').isVisible())
  ) {
    await studio.click()
  }
  await page().locator('[data-studio-prototype]').first().click()
  // Bei wenig Platz teilen sich Chat und Rückmeldungen den rechten Seitenbereich.
  const notes = page().locator('.segment-tabs [data-tab="notes"]')
  await expect(notes.or(field()).first()).toBeVisible()
  if (await notes.isVisible()) await notes.click()
  await expect(field()).toBeVisible()
}

test('Studio lässt nach gescheitertem Sichern das Fenster offen und stellt die neueste Fassung wieder her', async () => {
  test.setTimeout(90_000)
  const listeners = await startListeners()
  const dev = await startDevServer(listeners)
  const source = { kind: 'url', origin: dev.origin, route: '/' }
  const prototype = 'pr-01e2e0000000000001'
  const tab = { source, prototypeId: prototype, viewport: { preset: 'fit' } }
  const note = { id: 'an-01m9j631vryj1tbam6', prototype, route: '/', viewport: { width: 900, height: 600 } }
  const draft = { tab, note, text: 'Gesichert' }
  const original = await readFile(file, 'utf8').catch(() => undefined)
  try {
    await registerSources(projectFolder, [source])
    await openProject()
    expect(await inPage((data) => window.minimap.browser.save(data), { tabs: [tab], active: 0, draft })).toBe(true)
    await showDraft()
    await expect(field()).toHaveValue(draft.text)
    await showStartPage()
    const saved = await readFile(file, 'utf8')
    await writeFile(file, JSON.stringify({ ...JSON.parse(saved), version: 99 }))
    await field().fill(text)
    await expect(page().locator('.draft-actions [role=alert]')).toBeVisible()
    await host.window.close('Polarstern')
    await dialog().locator('.cancel').click()
    await expect(field()).toHaveValue(text)
    await host.window.close('Polarstern')
    await expect(dialog()).toBeVisible()
    await writeFile(file, saved)
    await dialog().locator('.confirm').click()
    await expect.poll(() => host.window.titles()).not.toContainEqual(expect.stringMatching(/^Polarstern/))
    await openProject()
    // Zuerst steht kurz ein vorläufiger Tab „Sessions“ vorn, mit offener Seitenleiste; das Studio klappt sie dann ein
    // (testarchitektur/98).
    await expect(page().getByRole('tab', { name: /^Studio, /, selected: true })).toBeVisible()
    await showDraft()
    await expect(field()).toHaveValue(text)
  } finally {
    await closeProject()
    if (original === undefined) await rm(file, { force: true })
    else await writeFile(file, original)
    dev.close()
    listeners.close()
    await rm(join(projectFolder, '.minimap', 'studio', 'prototypes', prototype + '.json'), { force: true })
  }
})
