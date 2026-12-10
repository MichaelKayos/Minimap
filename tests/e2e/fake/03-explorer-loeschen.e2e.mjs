import { access, chmod, mkdir, open, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { canvasPlan, liveFilename } from '../fixtures/fixtures.mjs'
import {
  Key,
  expect,
  find,
  fromCenter,
  holdKey,
  inPage,
  innerText,
  keys,
  pause,
  releaseKey,
  test,
  waitUntil
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  explorerRow,
  sidebarTab,
  isMac,
  menuOf,
  chooseInEntryMenu,
  restoreMenus,
  capture
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

/**
 * Hält `folder` an seinem Platz, bis die zurückgegebene Funktion es freigibt:
 * Papierkorb und Probe des Datei-Ports scheitern daran. Unter Windows hält eine
 * offene Datei darin den Ordner, sonst fehlen im Ordner darüber die Rechte.
 */
async function pinned(folder) {
  if (process.platform === 'win32') {
    const handle = await open(join(folder, 'test.json'), 'r')
    return () => handle.close()
  }
  const { mode } = await stat(project)
  await chmod(project, 0o555)
  return () => chmod(project, mode)
}

nordlicht(({ openProject }) => {
  test('aktualisiert den Explorer und öffnet den Dialog für eine neue Session', async () => {
    await openProject()
    await explorerRow('docs').click()
    await expect(explorerRow('Konzept.md')).toBeVisible()

    const file = join(project, 'docs', liveFilename)
    try {
      await writeFile(file, '# Eine neue Datei im Beispielprojekt\n')
      await expect(explorerRow(liveFilename)).toBeVisible()
    } finally {
      await rm(file, { force: true })
    }
    await expect(explorerRow(liveFilename)).not.toBeVisible()
    await find('#sidebar-panel-explorer button[aria-label="Alle zuklappen"]').click()
    await expect(explorerRow('Konzept.md')).not.toBeVisible()

    await holdKey(Key.Alt)
    try {
      await find('button*=Neue Session').click()
    } finally {
      await releaseKey(Key.Alt)
    }
    const form = find('dialog[open]')
    await expect(find('h1', form)).toHaveText('Neue Session', innerText)
    await expect(find('button*=Starten', form)).toBeEnabled()
    await capture('neue-session')
    await keys(Key.Escape)
    await expect(form).not.toBeVisible()
  })

  test('springt im Baum per Tippen, mit „Datei suchen“ über dem Baum und ohne Fußleiste (dateien/23)', async () => {
    await openProject()
    await expect(find('#environment-explorer footer')).not.toBeAttached()
    // Von oben nach unten: „Datei suchen“, dann der Baum. Die Suche steht im Explorer statt
    // in der Titelzeile; der Ordnerwechsel bleibt in der Titelzeile (app-rahmen/31).
    const order = await inPage(() => {
      const top = (selector) => document.querySelector(selector).getBoundingClientRect().top
      return [top('#environment-explorer .search-trigger'), top('#environment-explorer [role="tree"]')]
    })
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    const searchTrigger = find('#sidebar-panel-explorer button.search-trigger')
    await expect(searchTrigger).toBeVisible()
    await expect(searchTrigger).toHaveAttribute('aria-label', 'Datei suchen')
    await expect(find('kbd', searchTrigger)).toHaveText(isMac ? 'Cmd+P' : 'Ctrl+P', innerText)
    await expect(find('header.title-bar button.search')).not.toBeAttached()
    await expect(find('#environment-explorer .switch-folder')).not.toBeAttached()
    // Nur im Reiter „Explorer“.
    await sidebarTab('sessions').click()
    await expect(searchTrigger).not.toBeVisible()
    await sidebarTab('explorer').click()
    await expect(searchTrigger).toBeVisible()

    // Tippen springt zum ersten Eintrag mit diesem Anfang; nach einer Pause beginnt ein neues Wort.
    const cursor = () =>
      inPage(() => document.querySelector('#environment-explorer .row.cursor')?.title.split('\n')[0] ?? '')
    const expectCursor = (path) =>
      waitUntil(async () => (await cursor()) === path, { timeoutMsg: `Der Cursor steht nicht auf ${path}.` })
    await inPage(() => document.querySelector('#environment-explorer [role="tree"]').focus())
    // Auch die erste Taste direkt nach dem Neuladen springt (dateien/27).
    await keys('p')
    await expectCursor('plan.canvas')
    await pause(800)
    await keys('r', 'e')
    await expectCursor('README.md')
    await pause(800)
    await keys('s')
    await expectCursor('src')
    // Bild auf und ab: eine Seite weiter, hier bis an den Rand des kurzen Baums.
    const [firstRow, lastRow] = await inPage(() => {
      const rows = [...document.querySelectorAll('#sidebar-panel-explorer [role="treeitem"]')].map(
        (row) => row.title.split('\n')[0]
      )
      return [rows[0], rows.at(-1)]
    })
    await keys(Key.PageUp)
    await expectCursor(firstRow)
    await keys(Key.PageDown)
    await expectCursor(lastRow)
  })

  test('löscht über „Löschen …“ im Menü und eine Mehrfachauswahl mit Entf in den Papierkorb (dateien/24)', async () => {
    const names = ['loeschen-1.md', 'loeschen-2.md', 'loeschen-3.md', 'loeschen-4.md', 'loeschen-5.txt']
    for (const name of names) await writeFile(join(project, name), `# ${name}\n`)
    const row = (name) => find(`#environment-explorer [role="treeitem"][title="${name}"]`)
    const dialog = () => find('dialog.ask-dialog')
    // (`onDisk` statt `exists`: so heißt eine Funktion des Gerüsts.)
    const onDisk = (name) =>
      access(join(project, name)).then(
        () => true,
        () => false
      )
    const cursor = () =>
      inPage(() => document.querySelector('#environment-explorer .row.cursor')?.title.split('\n')[0] ?? '')
    const selectedRows = () =>
      inPage(() =>
        [...document.querySelectorAll('#environment-explorer [role="treeitem"][aria-selected="true"]')].map(
          (item) => item.title.split('\n')[0]
        )
      )
    const deleteKeys = isMac ? [Key.Meta, Key.Backspace] : [Key.Delete]
    try {
      await openProject()
      await expect(row('loeschen-4.md')).toBeVisible()

      // Ein Eintrag über das Menü: Rückfrage nennt ihn und den Papierkorb.
      const items = await menuOf(row('loeschen-1.md'))
      expect(items).toContainEqual(['Löschen …', true])
      await chooseInEntryMenu('Löschen …')
      await expect(dialog()).toBeVisible()
      await expect(find('h1', dialog())).toHaveText('„loeschen-1.md“ in den Papierkorb verschieben?', innerText)
      await expect(find('#ask-detail', dialog())).toContainText('Papierkorb', innerText)
      // Esc löscht nichts.
      await keys(Key.Escape)
      await expect(dialog()).not.toBeAttached()
      expect(await onDisk('loeschen-1.md')).toBe(true)

      await menuOf(row('loeschen-1.md'))
      await chooseInEntryMenu('Löschen …')
      await find('button=Löschen', dialog()).click()
      await expect(row('loeschen-1.md')).not.toBeAttached()
      expect(await onDisk('loeschen-1.md')).toBe(false)
      await waitUntil(async () => (await cursor()) === 'loeschen-2.md', {
        timeoutMsg: 'Der Fokus ging nicht auf den nächsten Eintrag.'
      })

      // Zwei per Mehrfachauswahl: Die erste ist offen, die Rückfrage nennt sie, ihre Vorschau schließt.
      await row('loeschen-2.md').click()
      await expect(find('.file-preview')).toBeVisible()
      // Umschalt-Klick wählt einen Bereich, Esc hebt die Auswahl auf.
      await row('loeschen-4.md').click({ modifiers: [Key.Shift] })
      expect(await selectedRows()).toEqual(['loeschen-2.md', 'loeschen-3.md', 'loeschen-4.md'])
      await keys(Key.Escape)
      await waitUntil(async () => (await selectedRows()).join() === 'loeschen-2.md')
      await row('loeschen-2.md').click({ force: true })
      // Umschalt+Pfeil erweitert per Tastatur, Strg/Cmd-Klick schaltet einzelne um.
      await keys(Key.Shift, Key.ArrowDown)
      await waitUntil(async () => (await selectedRows()).join() === 'loeschen-2.md,loeschen-3.md', {
        timeoutMsg: 'Umschalt+Pfeil wählte nicht.'
      })
      const toggleKey = isMac ? Key.Meta : Key.Ctrl
      await row('loeschen-4.md').click({ modifiers: [toggleKey] })
      expect(await selectedRows()).toEqual(['loeschen-2.md', 'loeschen-3.md', 'loeschen-4.md'])
      await row('loeschen-4.md').click({ modifiers: [toggleKey] })
      expect(await selectedRows()).toEqual(['loeschen-2.md', 'loeschen-3.md'])
      await keys(...deleteKeys)
      await expect(dialog()).toBeVisible()
      await expect(find('h1', dialog())).toHaveText('2 Einträge in den Papierkorb verschieben?', innerText)
      await expect(find('#ask-detail', dialog())).toContainText('Offen in Minimap', innerText)
      await find('button=Löschen', dialog()).click()
      await expect(row('loeschen-2.md')).not.toBeAttached()
      await expect(row('loeschen-3.md')).not.toBeAttached()
      expect(await onDisk('loeschen-2.md')).toBe(false)
      expect(await onDisk('loeschen-3.md')).toBe(false)
      await expect(find('.file-preview')).not.toBeAttached()
      expect(await onDisk('loeschen-4.md')).toBe(true)
      expect(await selectedRows()).not.toContain('loeschen-4.md')
      await waitUntil(async () => (await cursor()) === 'loeschen-4.md')

      // Ungespeicherte Änderungen: eigener Knopf, und die Rückfrage sagt, dass sie verloren gehen.
      await row('loeschen-5.txt').click()
      await expect(find('.file-preview [aria-label="Text der Datei"]')).toBeVisible()
      await inPage(() => {
        const field = document.querySelector('.file-preview [aria-label="Text der Datei"]')
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      })
      await keys('ungespeichert')
      await expect(find('.file-preview .dirty')).toBeVisible()
      await menuOf(row('loeschen-5.txt'))
      await chooseInEntryMenu('Löschen …')
      await expect(dialog()).toBeVisible()
      await expect(find('#ask-detail', dialog())).toContainText(
        'Ungespeicherte Änderungen gehen verloren: loeschen-5.txt',
        innerText
      )
      // Vorgewählt ist hier „Abbrechen“: Enter löscht nicht gleich.
      await expect(find('button=Abbrechen', dialog())).toBeFocused()
      await find('button=Trotzdem löschen', dialog()).click()
      await expect(dialog()).not.toBeAttached()
      await expect(row('loeschen-5.txt')).not.toBeAttached()
      await expect(find('.file-preview')).not.toBeAttached()
      expect(await onDisk('loeschen-5.txt')).toBe(false)
    } finally {
      for (const name of names) await rm(join(project, name), { force: true })
      await restoreMenus()
    }
  })

  test('löscht einen aufgeklappten Ordner mit offener Datei, fragt ohne Papierkorb eigens und warnt vor .minimap (dateien/24)', async () => {
    const folder = join(project, 'loesch-ordner')
    const single = join(project, 'ohne-papierkorb.txt')
    const settings = join(project, '.minimap')
    const board = join(project, 'loesch.canvas')
    await writeFile(board, canvasPlan)
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, 'datei.txt'), 'offen\n')
    await writeFile(single, 'bleibt?\n')
    await mkdir(settings, { recursive: true })
    await writeFile(join(settings, 'test.json'), '{}\n')
    const row = (path) => find(`#environment-explorer [role="treeitem"][title^="${path}"]`)
    const dialog = () => find('dialog.ask-dialog')
    const onDisk = (path) =>
      access(path).then(
        () => true,
        () => false
      )
    const deleteVia = async (path) => {
      await menuOf(row(path))
      await chooseInEntryMenu('Löschen …')
      await expect(dialog()).toBeVisible()
    }
    let trash
    let unpin
    try {
      await openProject()
      // Ein aufgeklappter Ordner, eine Datei darin offen: eine Rückfrage, die sie nennt, keine zweite.
      await row('loesch-ordner').click()
      await row('loesch-ordner/datei.txt').click()
      await expect(find('.file-preview')).toBeVisible()
      await deleteVia('loesch-ordner')
      await expect(find('h1', dialog())).toHaveText('„loesch-ordner“ in den Papierkorb verschieben?', innerText)
      await expect(find('#ask-detail', dialog())).toContainText('loesch-ordner/datei.txt', innerText)
      await find('button=Löschen', dialog()).click()
      await expect(row('loesch-ordner')).not.toBeAttached()
      await expect(dialog()).not.toBeAttached()
      await expect(find('.file-preview')).not.toBeAttached()
      expect(await onDisk(folder)).toBe(false)

      // Eine Canvas mit offenem Textfeld hat Ungeschriebenes: „Trotzdem löschen“, und sie schreibt sich nicht neu.
      await row('loesch.canvas').click()
      await expect(find('.canvas-view .vue-flow__pane')).toBeVisible()
      const free = await inPage(() => {
        const pane = document.querySelector('.vue-flow__pane').getBoundingClientRect()
        const cx = pane.x + pane.width / 2
        const cy = pane.y + pane.height / 2
        for (const [dx, dy] of [
          [0, 150],
          [0, -150],
          [250, 100],
          [-250, 100],
          [250, -100],
          [-250, -100]
        ]) {
          if (document.elementFromPoint(cx + dx, cy + dy)?.classList.contains('vue-flow__pane')) return { x: dx, y: dy }
        }
        return null
      })
      expect(free).not.toBeNull()
      await find('.vue-flow__pane').dblclick({ position: await fromCenter(find('.vue-flow__pane'), free) })
      await expect(find('.canvas-view textarea')).toBeFocused()
      await keys('Noch nicht geschrieben')
      await deleteVia('loesch.canvas')
      await expect(find('#ask-detail', dialog())).toContainText(
        'Ungespeicherte Änderungen gehen verloren: loesch.canvas',
        innerText
      )
      await find('button=Trotzdem löschen', dialog()).click()
      await expect(row('loesch.canvas')).not.toBeAttached()
      await expect(find('.canvas-view')).not.toBeAttached()
      await pause(1000)
      expect(await onDisk(board)).toBe(false)

      // Ohne Papierkorb: zweite Rückfrage, „Abbrechen“ vorgewählt; ohne Ja bleibt die Datei.
      trash = await host.mockShell('trash')
      await trash.rejectWith('Operation was aborted')
      await deleteVia('ohne-papierkorb.txt')
      await find('button=Löschen', dialog()).click()
      await expect(find('h1', dialog())).toHaveText('Kein Papierkorb verfügbar. Endgültig löschen?', innerText)
      await expect(find('button=Abbrechen', dialog())).toBeFocused()
      await find('button=Abbrechen', dialog()).click()
      await expect(dialog()).not.toBeAttached()
      expect(await onDisk(single)).toBe(true)
      await deleteVia('ohne-papierkorb.txt')
      await find('button=Löschen', dialog()).click()
      await find('button=Endgültig löschen', dialog()).click()
      await expect(row('ohne-papierkorb.txt')).not.toBeAttached()
      expect(await onDisk(single)).toBe(false)

      // Andere Fehler: ein Hinweis, der den Eintrag und den Grund nennt; nichts wird endgültig gelöscht.
      // Den Grund liefert die Probe des Datei-Ports, nicht die Meldung des Papierkorbs (technik/164):
      // `.minimap` lässt sich wirklich nicht bewegen.
      await trash.rejectWith('EACCES: permission denied')
      unpin = await pinned(settings)
      await deleteVia('.minimap')
      // Heikle Ordner an der Wurzel: eigene Warnung, „Abbrechen“ vorgewählt.
      await expect(find('#ask-warning', dialog())).toContainText('„.minimap“', innerText)
      await expect(find('button=Abbrechen', dialog())).toBeFocused()
      await find('button=Löschen', dialog()).click()
      const notice = find('.window-notice')
      await expect(notice).toContainText('Ein Eintrag ließ sich nicht löschen.', innerText)
      await expect(find('.notice-detail', notice)).toHaveText(
        /^\.minimap: (Dafür fehlen die Rechte\.|Ein anderes Programm hält die Datei\.)$/,
        innerText
      )
      await expect(find('.notice-detail', notice)).not.toContainText('EACCES', innerText)
      await expect(dialog()).not.toBeAttached()
      expect(await onDisk(join(settings, 'test.json'))).toBe(true)
    } finally {
      await unpin?.()
      await trash?.restore()
      await restoreMenus()
      await rm(folder, { recursive: true, force: true })
      await rm(single, { force: true })
      await rm(board, { force: true })
      await rm(settings, { recursive: true, force: true })
    }
  })
})
