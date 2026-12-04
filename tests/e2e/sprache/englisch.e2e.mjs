// Stufe „englisch“ (Feinschliff 21): Start mit MINIMAP_LANGUAGE=en. Die App ist
// vom ersten Bild an englisch, Menü und Fenster.
import { $, browser, expect } from '@wdio/globals'

describe('Start mit MINIMAP_LANGUAGE=en', () => {
  after(async () => {
    await browser.electron.execute(() => {
      setImmediate(() => process.getBuiltinModule('node:inspector').close())
    }).catch(() => {})
  })

  it('zeigt Startseite und Menü auf Englisch', async () => {
    await expect($('h1=Home')).toBeDisplayed()
    expect(await browser.execute(() => [document.documentElement.lang, window.minimap.language])).toEqual(['en', 'en'])
    const labels = await browser.electron.execute((electron) =>
      electron.Menu.getApplicationMenu().items.map((item) => item.label))
    const own = ['File', 'Edit', 'View', 'Go', 'Window', 'Help']
    expect(labels).toEqual(process.platform === 'darwin' ? ['Minimap', ...own] : own)
  })
})
