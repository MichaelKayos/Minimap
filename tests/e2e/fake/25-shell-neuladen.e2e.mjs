// Shell übersteht das Neuladen (terminal/48): Ein Programm in der Shell läuft durch das Neuladen
// weiter, die neue Seite zeigt Kachel, Feld und die Ausgabe von vorher und von währenddessen,
// ohne zweiten Prozess. Die Shell ist `tests/e2e/fixtures/fake-shell.cjs`; Frist, Puffer und
// Schließen nach dem Neuladen prüfen die Unit-Tests mit Fake-PTY (`terminals.test.ts`).
import { expect, find, findAll, inPage, innerText, keys, page, test, waitUntil } from '../support/harness.mjs'
import { environmentReady, goTo, sidebarTab, treeRow } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

/** Der Puffer des Terminals der Shell, in Kachel oder Feld, als Text. */
const bufferText = () =>
  inPage(() => {
    const buffer = document.querySelector('.shell-terminal .host')?.minimapTerminal?.buffer.active
    if (!buffer) return ''
    const rows = []
    for (let row = 0; row < buffer.length; row += 1) rows.push(buffer.getLine(row)?.translateToString(true) ?? '')
    return rows.join('\n')
  })

/** Die Nummern der Zeilen `tick n` im Puffer. */
const ticks = async () => [...(await bufferText()).matchAll(/tick (\d+)/g)].map((match) => Number(match[1]))

nordlicht(({ openProject }) => {
  test('Neuladen mit laufender Shell', async () => {
    const name = 'Build für alle Pakete mit ausführlichen Protokollen und allen Prüfungen des aktuellen Projekts'
    await openProject()
    await find('.new-actions button.new-terminal').click()
    await expect(find('.shell-pane')).toBeVisible()
    await waitUntil(async () => (await bufferText()).includes('fake$'), { timeoutMsg: 'Die Shell meldet sich nicht.' })
    await find('.shell-pane .pane-more').click()
    await find('button=Terminal umbenennen').click()
    const rename = find('dialog.shell-rename-dialog')
    await find('input', rename).fill(name)
    await find('button.confirm', rename).click()
    await expect(find('.shell-pane h1')).toHaveText(name, innerText)
    await waitUntil(async () => (await inPage(() => window.minimap.shell.kept()))[0]?.name === name)
    await find('.shell-terminal .xterm-helper-textarea').focus()
    await keys('ticken', 'Enter')
    await waitUntil(async () => (await ticks()).length >= 3, { timeoutMsg: 'Das Programm schreibt nicht.' })
    const before = Math.max(...(await ticks()))

    await page().reload()
    await expect(find(environmentReady)).toBeVisible()

    // Kachel wie vorher: eine Shell, offen, in der Anordnung; kein zweiter Prozess. Die Anordnung
    // kommt wie die mit Sessions hinter dem Raster zurück.
    await expect(findAll('.raster > article.shell')).toHaveCount(1)
    const tile = find('.raster > article.shell')
    await expect(tile.locator('h2')).toHaveText(name, innerText)
    const position = await inPage(() => {
      const heading = document.querySelector('.raster > article.shell .heading')
      const title = heading?.querySelector('.open-session')
      const rename = heading?.querySelector('button[aria-label="Terminal umbenennen"]')?.getBoundingClientRect()
      const close = heading?.querySelector('.close-shell')?.getBoundingClientRect()
      if (!title || !rename || !close) throw new Error('Titel oder Knöpfe der Shell fehlen.')
      return {
        truncated: title.scrollWidth > title.clientWidth,
        titleRight: title.getBoundingClientRect().right,
        renameLeft: rename.left,
        renameTop: rename.top,
        closeLeft: close.left,
        closeTop: close.top
      }
    })
    expect(position.truncated).toBe(true)
    expect(position.titleRight).toBeLessThanOrEqual(position.renameLeft)
    expect(position.renameTop).toBe(position.closeTop)
    expect(position.renameLeft).toBeLessThan(position.closeLeft)
    await expect(tile.locator('.state-word')).toHaveText('offen', innerText)
    await expect(tile.locator('.in-layout')).toBeVisible()
    const kept = await inPage(() => window.minimap.shell.kept())
    expect(kept).toHaveLength(1)
    await sidebarTab('sessions').click()
    await expect(treeRow(name)).toBeVisible()

    // Der Darstellungswechsel behält das Terminal der Kachel und macht die Shell in der Tabelle erreichbar.
    const host = tile.locator('.shell-terminal .host')
    await host.evaluate((element) => {
      element.dataset['keptPreview'] = 'true'
    })
    await find('button=Tabelle').click()
    await expect(find('.terminal-table .row-title')).toHaveText(name, innerText)
    await expect(tile).not.toBeVisible()
    const creationRow = find('.new-card.compact')
    const background = await creationRow.evaluate((element) => getComputedStyle(element).backgroundColor)
    await find('.new-card.compact .new-session').hover()
    await expect(creationRow).toHaveCSS('background-color', background)
    expect(await inPage(() => window.minimap.shell.kept())).toHaveLength(1)
    await find('button=Karten').click()
    await expect(host).toHaveAttribute('data-kept-preview', 'true')

    // Die Ausgabe von vorher steht wieder da, das Programm lief weiter, und nichts fehlt dazwischen.
    await waitUntil(async () => (await bufferText()).includes('ticken'), { timeoutMsg: 'Der Puffer fehlt.' })
    await waitUntil(async () => Math.max(...(await ticks())) > before + 5, { timeoutMsg: 'Das Programm steht.' })
    const seen = await ticks()
    expect(seen).toEqual(seen.map((_, at) => (seen[0] ?? 0) + at))

    // Im Feld nimmt sie wieder Eingabe an: ^C hält das Programm an, die Eingabezeile kommt.
    await tile.locator('.open-session').click()
    await expect(findAll('.shell-pane')).toHaveCount(1)
    await expect(find('.shell-pane h1')).toHaveText(name, innerText)
    await inPage((shellId) => window.minimap.shell.write({ shellId, data: '\x03' }), kept[0]?.shellId ?? '')
    await waitUntil(async () => (await bufferText()).includes('TICKEN ENDE'), { timeoutMsg: '^C kommt nicht an.' })

    // Eine neue Shell der neu geladenen Seite trägt deren Vorsatz: Keine Nummer kommt zweimal,
    // auch nicht die einer Shell von vor dem Neuladen.
    await goTo('backToGrid')
    await find('.new-actions button.new-terminal').click()
    await expect(findAll('.raster > article.shell')).toHaveCount(2)
    await waitUntil(async () => (await inPage(() => window.minimap.shell.kept())).length === 2, {
      timeoutMsg: 'Die neue Shell startet nicht.'
    })
    const ids = (await inPage(() => window.minimap.shell.kept())).map(({ shellId }) => shellId)
    expect(ids[0]).toBe(kept[0]?.shellId)
    expect(ids[1]).toMatch(/^[0-9a-z]+-1$/)
  })
})
