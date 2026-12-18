// Stufe „englisch“ (Feinschliff 21): Start mit MINIMAP_LANGUAGE=en. Die App ist
// vom ersten Bild an englisch; Menü und Fenster prüfen die Vitest-Tests der Sprache.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Key, expect, find, innerText, keys, switchTo, test, waitUntil, windows, e2eRoot } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'

// setup-onboarding/05: Die Dateien der Einrichtung entstehen in der Sprache, die der Dialog wählt, nicht in der der App.
test.describe('Projekt einrichten mit anderer Sprache der Dateien (setup-onboarding/05)', () => {
  test('schreibt deutsche Dateien, obwohl die App englisch ist', async () => {
    const folder = join(e2eRoot, 'Westwind')
    await rm(folder, { recursive: true, force: true })
    await mkdir(folder, { recursive: true })
    await expect(find('h1=Home')).toBeVisible()
    const known = windows()
    const choose = await host.mockDialog('chooseFolder')
    try {
      await choose.resolveWith(folder)
      await find('button*=Open folder').click()
      await switchTo(
        await waitUntil(() => windows().find((one) => !known.includes(one)), { timeoutMsg: 'Kein neues Fenster' })
      )
    } finally {
      await choose.restore()
    }
    // Erst wenn die Liste geladen ist, hört das Fenster auf das Menü.
    await expect(find('button*=Ended (')).toBeVisible()
    await waitUntil(() => host.menu.clickIdIfEnabled('project-setup', { containing: 'Westwind' }), {
      timeoutMsg: 'Set Up Project … fehlt im Menü'
    })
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
    expect(
      await readFile(join(folder, '.scratch', 'erste-schritte', 'issues', '01-einrichtung-pruefen.md'), 'utf8')
    ).toContain('# 01: Einrichtung prüfen')
    const workflow = JSON.parse(await readFile(join(folder, '.minimap', 'workflow.json'), 'utf8'))
    expect(workflow.columns[0].title).toBe('Eingang')
    expect((await readdir(join(folder, '.minimap', 'templates'))).length).toBeGreaterThan(0)
    expect(await readFile(join(folder, '.minimap', 'templates', 'umsetzen.md'), 'utf8')).toContain('Setze')

    // HTML-Vorschau (dateien/19): Umschalter und Leiste für einen Link nach außen stehen englisch da.
    await keys(Key.Escape)
    await expect(dialog).not.toBeAttached()
    await writeFile(
      join(folder, 'Seite.html'),
      '<!doctype html><a id="weg" href="https://example.invalid/ziel">Ziel</a>'
    )
    // Ein neuer Ordner beginnt im Workspace (app-rahmen/65): erst Dateien im Ribbon.
    await find('#ribbon-explorer').click()
    await find('[role="treeitem"]*=Seite.html').click()
    const preview = find('[aria-label="File content"]')
    await expect(find('button=Rendered')).toBeVisible()
    await expect(find('button=Source')).toBeVisible()
    await find('#weg', find('iframe', preview).contentFrame()).click()
    const banner = find('.link-request', preview)
    await expect(banner).toContainText('The page wants to open https://example.invalid/ziel.', innerText)
    await expect(find('button=Open in browser', banner)).toBeVisible()
    await find('button=Dismiss', banner).click()
    await expect(banner).not.toBeAttached()
  })
})
