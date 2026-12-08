// Stufe „englisch“ (Feinschliff 21): Start mit MINIMAP_LANGUAGE=en. Die App ist
// vom ersten Bild an englisch, Menü und Fenster.
import { mkdir, readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, find, inPage, innerText, main, mockMain, switchTo, test, waitUntil, windows } from '../support/harness.mjs'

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

// app-rahmen/26: Die Dateien der Einrichtung entstehen in der Sprache, die der Dialog wählt, nicht in der der App.
test.describe('Projekt einrichten mit anderer Sprache der Dateien (app-rahmen/26)', () => {
  test('schreibt deutsche Dateien, obwohl die App englisch ist', async () => {
    const folder = join(process.env.MINIMAP_E2E_ROOT, 'Westwind')
    await rm(folder, { recursive: true, force: true })
    await mkdir(folder, { recursive: true })
    await expect(find('h1=Home')).toBeVisible()
    const known = windows()
    const choose = await mockMain('dialog', 'showOpenDialog')
    try {
      await choose.resolveWith({ canceled: false, filePaths: [folder] })
      await find('button*=Open folder').click()
      await switchTo(await waitUntil(() => windows().find((one) => !known.includes(one)), { timeoutMsg: 'Kein neues Fenster' }))
    } finally {
      await choose.restore()
    }
    // Erst wenn die Liste geladen ist, hört das Fenster auf das Menü.
    await expect(find('button*=Ended (')).toBeVisible()
    await waitUntil(() => main((electron) => {
      const window = electron.BrowserWindow.getAllWindows().find((one) => one.getTitle().includes('Westwind'))
      const item = electron.Menu.getApplicationMenu()?.getMenuItemById('project-setup')
      if (!window || !item?.enabled) return false
      item.click(undefined, window)
      return true
    }), { timeoutMsg: 'Set Up Project … fehlt im Menü' })
    const dialog = find('dialog[open].setup-dialog')
    await expect(dialog).toBeVisible()

    // Vorbelegt mit der Sprache der App; die Wahl plant neu.
    await expect(find('button[aria-pressed="true"]=English', dialog)).toBeVisible()
    await expect(dialog).toContainText('getting-started', innerText)
    await find('button=Deutsch', dialog).click()
    await expect(find('button[aria-pressed="true"]=Deutsch', dialog)).toBeVisible()
    await expect(dialog).toContainText('erste-schritte', innerText)
    // Die Oberfläche bleibt englisch.
    await expect(find('h1=Set Up Project', dialog)).toBeVisible()

    await find('.session-choice input[type="checkbox"]', dialog).click()
    await find('button[type="submit"]', dialog).click()
    await expect(find('.outcome', dialog)).toContainText('Set up.', innerText)

    const setup = JSON.parse(await readFile(join(folder, '.minimap', 'setup.json'), 'utf8'))
    expect(setup.language).toBe('de')
    expect(await readFile(join(folder, 'docs', 'agents', 'issue-tracker.md'), 'utf8')).toContain('## Abnahmekriterien')
    expect(await readFile(join(folder, '.scratch', 'erste-schritte', 'issues', '01-einrichtung-pruefen.md'), 'utf8')).toContain('# 01: Einrichtung prüfen')
    const workflow = JSON.parse(await readFile(join(folder, '.minimap', 'workflow.json'), 'utf8'))
    expect(workflow.columns[0].title).toBe('Eingang')
    expect((await readdir(join(folder, '.minimap', 'templates'))).length).toBeGreaterThan(0)
    expect(await readFile(join(folder, '.minimap', 'templates', 'umsetzen.md'), 'utf8')).toContain('Setze')
  })
})
