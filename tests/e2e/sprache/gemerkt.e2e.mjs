// Stufe „sprache“ (Feinschliff 21): Die App läuft ohne MINIMAP_LANGUAGE. Die im
// Menü gewählte Sprache steht in `userData/settings.json` und gilt nach einem
// Neustart weiter (offenes Kriterium in .scratch/app-rahmen/issues/06).
import { $, browser, expect } from '@wdio/globals'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const settingsFile = join(process.env.MINIMAP_E2E_ROOT, 'profile', 'settings.json')

/** Wählt im Menü „Ansicht → Sprache“ den Eintrag mit diesem Namen. */
const chooseLanguage = (label) => browser.electron.execute((electron, wanted) => {
  const all = (items) => items.flatMap((item) => [item, ...(item.submenu ? all(item.submenu.items) : [])])
  all(electron.Menu.getApplicationMenu().items).find((item) => item.type === 'radio' && item.label === wanted).click()
}, label)

/** Beendet die App und startet sie mit demselben Profil neu. */
// Nach `reloadSession` verbindet sich `browser.electron` nicht neu (gemessen mit
// wdio-electron-service): Danach prüft der Fall nur noch die Seite.
async function restart() {
  await browser.electron.execute(() => {
    setImmediate(() => process.getBuiltinModule('node:inspector').close())
  }).catch(() => {})
  await browser.reloadSession()
}

describe('Sprache ohne MINIMAP_LANGUAGE', () => {
  after(async () => {
    await browser.electron.execute(() => {
      setImmediate(() => process.getBuiltinModule('node:inspector').close())
    }).catch(() => {})
  })

  it('merkt sich die im Menü gewählte Sprache über einen Neustart', async () => {
    await browser.waitUntil(async () => (await browser.execute(() => document.querySelector('h1')?.textContent ?? '')) !== '')
    expect(await browser.electron.execute(() => process.env.MINIMAP_LANGUAGE)).toBeUndefined()

    await chooseLanguage('English')
    await expect($('h1=Home')).toBeDisplayed()
    expect(JSON.parse(await readFile(settingsFile, 'utf8')).language).toBe('en')

    await restart()
    await expect($('h1=Home')).toBeDisplayed()
    expect(await browser.execute(() => [document.documentElement.lang, window.minimap.language])).toEqual(['en', 'en'])
  })
})
