// Shell: Ende nach `exit` und Schließen (terminal/43): Code 0 nimmt Kachel und Feld mit, ein
// anderer Code lässt beide mit „beendet (Code n)“ stehen, mit „Schließen“ und „Neu öffnen“;
// ✕ in der Kopfzeile und „Feld schließen“ (`Strg+Umschalt+W`) schließen das Feld.
// „Terminal schließen“ steht im ⋯-Menü. Die Shell ist `tests/e2e/fixtures/fake-shell.cjs` (`exit [n]`); sie startet keine
// Kindprozesse, darum fragt hier nichts. Rückfrage, Zuordnung der Enden und den Prozessbaum prüfen
// die Unit-Tests (`shells.test.ts`, `shell-facts.test.ts`, `terminals.test.ts`, ADR 0018).
import { expect, find, findAll, inPage, innerText, keys, test, waitUntil } from '../support/harness.mjs'
import { goTo } from './support/shared.mjs'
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

/** Öffnet eine Shell über die Karte und wartet auf ihre Eingabezeile. */
async function newShell() {
  await find('.new-actions button.new-terminal').click()
  await expect(find('.shell-pane')).toBeVisible()
  await waitUntil(async () => (await bufferText()).includes('fake$'), { timeoutMsg: 'Die Shell meldet sich nicht.' })
}

/** Die Shells, die der Hauptprozess für das Fenster noch hält. */
const kept = () => inPage(() => window.minimap.shell.kept())

nordlicht(({ openProject }) => {
  test('`exit` mit Code 0: Kachel und Feld verschwinden', async () => {
    await openProject()
    await newShell()
    await keys('exit', 'Enter')
    await expect(findAll('.shell-pane')).toHaveCount(0)
    await expect(findAll('.raster > article.shell')).toHaveCount(0)
    expect(await kept()).toEqual([])
  })

  test('`exit 3`: Kachel und Feld bleiben mit „beendet (Code 3)“ und lesbarer Ausgabe; „Neu öffnen“ an derselben Stelle, ✕ entfernt', async () => {
    await openProject()
    await newShell()
    const [first] = await kept()
    await keys('pwd', 'Enter')
    await keys('exit 3', 'Enter')
    const header = find('.shell-pane .bar')
    await expect(header.locator('.state-word')).toHaveText('beendet (Code 3)', innerText)
    await expect(header.locator('button.reopen')).toHaveText('Neu öffnen', innerText)
    await expect(header.locator('button.close-pane')).toHaveAttribute('aria-label', 'Feld schließen')
    // Die letzte Ausgabe bleibt lesbar.
    expect(await bufferText()).toContain('exit 3')

    // „Neu öffnen“: eine neue Shell im selben Feld, die alte vergisst der Hauptprozess.
    await header.locator('button.reopen').click()
    await waitUntil(async () => (await bufferText()).includes('fake$'), {
      timeoutMsg: 'Die neue Shell meldet sich nicht.'
    })
    await expect(find('.shell-pane .bar .state-word')).toHaveText('offen', innerText)
    await expect(findAll('.shell-pane')).toHaveCount(1)
    await expect(findAll('.raster > article.shell')).toHaveCount(1)
    const now = await kept()
    expect(now).toHaveLength(1)
    expect(now[0]?.shellId).not.toBe(first?.shellId)

    // Wieder beendet, zurück im Raster: ✕ auf der Kachel entfernt sie. Über die API, nicht
    // über die Tastatur: Wo nach dem Klick auf „Neu öffnen“ der Fokus steht, prüft dieser Fall nicht.
    await inPage((shellId) => window.minimap.shell.write({ shellId, data: 'exit 3\r' }), now[0]?.shellId ?? '')
    await goTo('backToGrid')
    const tile = find('.raster > article.shell')
    await expect(tile.locator('.state-word')).toHaveText('beendet (Code 3)', innerText)
    await expect(tile.locator('.tile-meta button')).toHaveText(['Neu öffnen'], innerText)
    await tile.locator('button.close-shell').click()
    await expect(findAll('.raster > article.shell')).toHaveCount(0)
    expect(await kept()).toEqual([])
  })

  test('✕ schließt das Feld; „Terminal schließen“ im ⋯-Menü beendet die Shell ohne laufendes Programm', async () => {
    await openProject()
    await newShell()
    const [shell] = await kept()
    await find('.shell-pane .bar button.close-pane').click()
    await expect(findAll('.shell-pane')).toHaveCount(0)
    await expect(find('.raster > article.shell .state-word')).toHaveText('offen', innerText)
    expect(await kept()).toEqual([shell])

    await find('.raster > article.shell button.open-session').click()
    await find('.shell-pane .bar button.pane-more').click()
    await find('button[role="menuitem"]*=Terminal schließen').click()
    await expect(findAll('.ask-dialog')).toHaveCount(0)
    await expect(findAll('.shell-pane')).toHaveCount(0)
    await expect(findAll('.raster > article.shell')).toHaveCount(0)
    await waitUntil(async () => (await kept()).length === 0, { timeoutMsg: 'Der Hauptprozess hält die Shell noch.' })
  })

  test('„Feld schließen“ (Strg+Umschalt+W) lässt die Shell offen', async () => {
    await openProject()
    await newShell()
    await goTo('closePane')
    await expect(findAll('.shell-pane')).toHaveCount(0)
    await expect(find('.raster > article.shell .state-word')).toHaveText('offen', innerText)
  })
})
