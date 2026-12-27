// Stufe „sprache“ (app-rahmen/75): Die App läuft ohne MINIMAP_LANGUAGE. Die Sprache auf der Seite Einstellungen geht
// denselben Weg wie die Wahl im Menü: Oberfläche, offener Dialog und Häkchen im Menü folgen, nach einem Neustart gilt sie weiter.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, find, inPage, restartApp, test, waitUntil, e2eRoot } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { openProject } from '../support/session-tree.mjs'

const settingsFile = join(e2eRoot, 'profile', 'settings.json')

test.describe('Sprache auf der Seite Einstellungen', () => {
  test('Englisch auf der Seite gilt für Oberfläche und Menü und über einen Neustart', async () => {
    await waitUntil(async () => (await inPage(() => document.querySelector('h1')?.textContent ?? '')) !== '')
    // Ein fester Anfang, wie das System auch eingestellt ist; die Namen der Sprachen stehen in ihrer eigenen Sprache.
    await host.menu.chooseRadio('Deutsch')
    await openProject()

    await find('#ribbon-settings').click()
    await expect(find('.settings-page h1')).toHaveText('Allgemein')
    await find('.settings-page[data-section="general"] select[name="language"]').selectOption('en')

    await expect(find('.settings-page h1')).toHaveText('General')
    await expect(find('#ribbon-settings')).toHaveAttribute('aria-label', 'Settings')
    await expect(find('.settings-page[data-section="general"] select[name="language"]')).toHaveValue('en')
    expect(await host.menu.radioChecked('English')).toBe(true)
    expect(JSON.parse(await readFile(settingsFile, 'utf8')).language).toBe('en')

    // Mit offenem Dialog, in beide Richtungen: Ribbon, Seite und Dialog folgen sofort (performance/11).
    await waitUntil(() => host.menu.clickIdIfEnabled('key-overview', { containing: 'Nordlicht' }), {
      timeoutMsg: 'Tastenkürzel fehlt im Menü'
    })
    const overview = find('dialog[open].key-overview')
    await expect(find('h1=Keyboard shortcuts', overview)).toBeVisible()
    await host.menu.chooseRadio('Deutsch')
    await expect(find('h1=Tastenkürzel', overview)).toBeVisible()
    await expect(find('.settings-page h1')).toHaveText('Allgemein')
    await host.menu.chooseRadio('English')
    await expect(find('h1=Keyboard shortcuts', overview)).toBeVisible()
    await expect(find('#ribbon-settings')).toHaveAttribute('aria-label', 'Settings')

    await restartApp()
    await expect(find('h1=Home')).toBeVisible()
    expect(await inPage(() => [document.documentElement.lang, window.minimap.language])).toEqual(['en', 'en'])
    expect(await host.menu.radioChecked('English')).toBe(true)
    // Für die Datei danach: wieder wie das System.
    await host.menu.chooseRadio('System language')
  })
})
