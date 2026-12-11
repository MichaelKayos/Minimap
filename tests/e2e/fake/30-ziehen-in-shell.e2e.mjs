// Dateien und Ordner aus dem Baum in eine Shell ziehen (terminal/61): der absolute Pfad in der
// Schreibweise der Shell, dahinter ein Leerzeichen, ohne Enter; im Feld und in der Kachel. Die
// Randzonen des Feldes öffnen eine Datei weiter daneben; eine beendete Shell nimmt nichts an. Die
// Shell ist `tests/e2e/fixtures/fake-shell.cjs` und zeigt, was ankommt; als unbekannte Shell schreibt
// sie unter Windows wie PowerShell, sonst wie POSIX. Die Schreibweise je Shell und Dateien aus dem
// Dateimanager des Systems prüfen die Unit-Tests (`shell-quote.test.ts`, `ShellTerminal.test.ts`).
import { join } from 'node:path'
import {
  expect,
  find,
  findAll,
  inPage,
  innerText,
  keys,
  pause,
  pointer,
  releaseInput,
  test,
  waitUntil
} from '../support/harness.mjs'
import { backToGrid, isWindows, project, sidebarTab } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

/** Der Puffer des Terminals der Shell, in Kachel oder Feld; umbrochene Zeilen wieder als eine. */
const bufferText = () =>
  inPage(() => {
    const buffer = document.querySelector('.shell-terminal .host')?.minimapTerminal?.buffer.active
    if (!buffer) return ''
    let text = ''
    for (let row = 0; row < buffer.length; row += 1) {
      const line = buffer.getLine(row)
      text += `${line?.isWrapped ? '' : '\n'}${line?.translateToString(true) ?? ''}`
    }
    return text
  })

/** Wie die Shell der E2E den Pfad bekommt: unter Windows wie PowerShell, sonst wie POSIX. */
const quoted = (name) => (isWindows ? `"${join(project, name)}" ` : `'${join(project, name)}' `)
const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)

// Dass nichts geschieht, lässt sich nur abwarten.
const settle = () => pause(500)

/** Öffnet eine Shell über die Karte und wartet auf ihre Eingabezeile. */
async function newShell() {
  await sidebarTab('explorer').click()
  await find('.new-actions button.new-terminal').click()
  await expect(find('.shell-pane')).toBeVisible()
  await waitUntil(async () => (await bufferText()).includes('fake$'), { timeoutMsg: 'Die Shell meldet sich nicht.' })
}

// Jeder Fall mit eigener Shell: Ändert sich die Größe des Terminals, zeichnet ConPTY (Windows) die
// Zeilen neu, ohne sie als umbrochen zu kennzeichnen; ein Pfad über zwei Zeilen fände sich nicht mehr.
nordlicht(({ openProject }) => {
  test('im Feld: Datei und Ordner aus dem Baum als absoluter Pfad, ohne Enter (terminal/61)', async () => {
    await openProject()
    await newShell()
    const stage = find('.shell-pane .stage')

    // Die Datei, danach hat die Shell die Tastatur.
    await fileRow('README.md').dragTo(stage)
    await waitUntil(async () => (await bufferText()).includes(`fake$ ${quoted('README.md')}`), {
      timeoutMsg: 'Der Pfad der Datei kam nicht in der Shell an.'
    })
    await waitUntil(() => inPage(() => !!document.activeElement?.closest('.shell-pane .stage .xterm')), {
      timeoutMsg: 'Nach dem Ablegen hat die Shell nicht die Tastatur.'
    })
    // Ein Ordner ebenso; beides steht in derselben Eingabezeile, nichts wurde abgeschickt.
    await fileRow('docs').dragTo(stage)
    await waitUntil(async () => (await bufferText()).includes(`fake$ ${quoted('README.md')}${quoted('docs')}`), {
      timeoutMsg: 'Der Pfad des Ordners kam nicht in der Shell an.'
    })
    expect(await bufferText()).not.toContain('unbekannt')
  })

  test('in der Kachel im Raster: nimmt den Ordner an (terminal/61)', async () => {
    await openProject()
    await newShell()
    await backToGrid()
    const live = find('.raster > article.shell .live')
    await waitUntil(() => inPage(() => !!document.querySelector('article.shell .live .host')?.minimapTerminal))
    await fileRow('docs').dragTo(live)
    await waitUntil(async () => (await bufferText()).includes(`fake$ ${quoted('docs')}`), {
      timeoutMsg: 'Die Kachel der Shell nahm den Ordner nicht an.'
    })
    // Auf der Kachel bleibt die Ansicht, wie sie ist.
    await expect(find('.raster > article.shell')).toBeVisible()
  })

  test('am Rand des Feldes öffnet eine Datei daneben, die Shell bekommt nichts (terminal/61)', async () => {
    await openProject()
    await newShell()
    const edge = await inPage(() => {
      const { right, top, height } = document.querySelector('.shell-pane').getBoundingClientRect()
      return { x: Math.round(right - 12), y: Math.round(top + height / 2) }
    })
    await pointer.moveTo(fileRow('README.md'))
    await pointer.down()
    await pointer.moveBy(12, 0)
    await pointer.move(edge.x, edge.y)
    await pause(300)
    await expect(find('[data-zone="right"]')).toBeAttached()
    await releaseInput()
    await expect(find('.file-preview')).toBeVisible()
    await expect(findAll('section.field')).toHaveCount(2)
    await settle()
    expect(await bufferText()).not.toContain('README')
  })

  test('eine beendete Shell nimmt nichts an (terminal/61)', async () => {
    await openProject()
    await newShell()
    await keys('exit 3', 'Enter')
    await expect(find('.shell-pane .bar .state-word')).toHaveText('beendet (Code 3)', innerText)
    // Das Echo von „exit 3“ kann nach dem Zustandswort ankommen; verglichen wird mit dem fertigen Puffer.
    await expect.poll(bufferText).toContain('fake$ exit 3')
    await settle()
    const before = await bufferText()
    await fileRow('README.md').dragTo(find('.shell-pane .stage'))
    await settle()
    expect(await bufferText()).toBe(before)
  })
})
