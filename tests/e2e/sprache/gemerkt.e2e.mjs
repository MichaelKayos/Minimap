// Stufe „sprache“ (Feinschliff 21): Die App läuft ohne MINIMAP_LANGUAGE. Die im
// Menü gewählte Sprache steht in `userData/settings.json` und gilt nach einem
// Neustart weiter (offenes Kriterium in .scratch/app-rahmen/issues/06).
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, find, inPage, main, restartApp, test, waitUntil } from '../support/harness.mjs'

const settingsFile = join(process.env.MINIMAP_E2E_ROOT, 'profile', 'settings.json')

/** Wählt im Menü „Ansicht → Sprache“ den Eintrag mit diesem Namen. */
const chooseLanguage = (label) => main((electron, wanted) => {
  const all = (items) => items.flatMap((item) => [item, ...(item.submenu ? all(item.submenu.items) : [])])
  all(electron.Menu.getApplicationMenu().items).find((item) => item.type === 'radio' && item.label === wanted).click()
}, label)

/** Ob der Menüeintrag dieser Sprache gewählt ist. */
const languageChecked = (label) => main((electron, wanted) => {
  const all = (items) => items.flatMap((item) => [item, ...(item.submenu ? all(item.submenu.items) : [])])
  return all(electron.Menu.getApplicationMenu().items).find((item) => item.type === 'radio' && item.label === wanted)?.checked
}, label)

test.describe('Sprache ohne MINIMAP_LANGUAGE', () => {
  test('merkt sich die im Menü gewählte Sprache über einen Neustart', async () => {
    await waitUntil(async () => (await inPage(() => document.querySelector('h1')?.textContent ?? '')) !== '')
    expect(await main(() => process.env.MINIMAP_LANGUAGE)).toBeUndefined()

    await chooseLanguage('English')
    await expect(find('h1=Home')).toBeVisible()
    expect(JSON.parse(await readFile(settingsFile, 'utf8')).language).toBe('en')

    // Beendet die App und startet sie mit demselben Profil neu.
    await restartApp()
    await expect(find('h1=Home')).toBeVisible()
    expect(await inPage(() => [document.documentElement.lang, window.minimap.language])).toEqual(['en', 'en'])
    // Anders als unter WebdriverIO ist der Hauptprozess nach dem Neustart wieder erreichbar.
    expect(await languageChecked('English')).toBe(true)
  })
})
