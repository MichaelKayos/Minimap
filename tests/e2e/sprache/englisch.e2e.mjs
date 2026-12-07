// Stufe „englisch“ (Feinschliff 21): Start mit MINIMAP_LANGUAGE=en. Die App ist
// vom ersten Bild an englisch, Menü und Fenster.
import { expect, find, inPage, main, test } from '../support/harness.mjs'

test.describe('Start mit MINIMAP_LANGUAGE=en', () => {
  test('zeigt Startseite und Menü auf Englisch', async () => {
    await expect(find('h1=Home')).toBeVisible()
    expect(await inPage(() => [document.documentElement.lang, window.minimap.language])).toEqual(['en', 'en'])
    const labels = await main((electron) =>
      electron.Menu.getApplicationMenu().items.map((item) => item.label))
    const own = ['File', 'Edit', 'View', 'Go', 'Window', 'Help']
    expect(labels).toEqual(process.platform === 'darwin' ? ['Minimap', ...own] : own)
  })
})
