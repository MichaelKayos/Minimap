import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { canvasPlan, projectName } from '../fixtures/fixtures.mjs'
import {
  Key,
  expect,
  find,
  fromCenter,
  inPage,
  innerText,
  keys,
  pause,
  pointer,
  test,
  waitUntil
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  explorerRow,
  backToGrid,
  preview,
  coloredCode,
  expectGrid,
  closeOtherFields
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test('zeigt Markdown und Code in der Vorschau und führt zurück ins Raster', async () => {
    await openProject()
    await explorerRow('README.md').click()
    await expect(find('h1=README.md')).toBeVisible()
    await expect(find('article h1', preview())).toHaveText('Nordlicht', innerText)
    await find('button=Quelltext').click()
    await expect(preview()).toContainText('# Nordlicht', innerText)
    await expect(coloredCode()).toBeVisible()
    await find('button=Gerendert').click()
    await expect(find('article h1', preview())).toHaveText('Nordlicht', innerText)
    await keys(Key.Escape)
    await expectGrid()

    await explorerRow('src').click()
    await explorerRow('navigation.ts').click()
    // Die Anordnung mit README.md kommt zurück, die Datei daneben (terminal/35).
    await closeOtherFields()
    await expect(find('header .path')).toHaveText('src/navigation.ts', innerText)
    await expect(coloredCode()).toBeVisible()
    await expect(find('.code', preview())).toHaveText('export const views = ["Start", "Projekt"]', innerText)
    await backToGrid()
    await expectGrid()
  })

  const canvasFile = join(project, 'plan.canvas')
  const readCanvas = async () => JSON.parse(await readFile(canvasFile, 'utf8'))
  const nodeCenter = (id) =>
    inPage((nodeId) => {
      const box = document.querySelector(`.vue-flow__node[data-id="${nodeId}"]`).getBoundingClientRect()
      return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
    }, id)
  async function openCanvas() {
    await openProject()
    // Fenster so klein wie im CI-Runner: Dort bricht die Stilleiste um, und Ziehen nahe am Rand schiebt den Ausschnitt.
    await host.window.resizeContent(projectName, 1008, 655)
    await explorerRow('plan.canvas').click()
    await expect(find('.canvas-view')).toBeVisible()
    await expect(find('.vue-flow__node[data-id="n3"]')).toBeVisible()
    // Das erste Einpassen läuft nach dem Zeichnen; erst danach stehen die Knoten still.
    await pause(1000)
  }

  test('Canvas: öffnen, verschieben, von außen ändern', async () => {
    try {
      await openCanvas()
      await expect(find('.vue-flow__node[data-id="n1"]')).toContainText('Eins', innerText)
      const before = (await readCanvas()).nodes.find((node) => node.id === 'n3')
      const at = await nodeCenter('n3')
      // Nach rechts oben: n3 liegt unten, Ziehen zum unteren Rand würde den Ausschnitt mitschieben.
      await pointer.move(at.x, at.y)
      await pointer.down()
      await pointer.move(at.x + 20, at.y - 10, { duration: 100 })
      await pointer.move(at.x + 80, at.y - 40, { duration: 200 })
      await pointer.up()
      await waitUntil(async () => (await readCanvas()).nodes.find((node) => node.id === 'n3').x > before.x, {
        timeout: 3000,
        timeoutMsg: 'Das neue x des verschobenen Knotens steht nicht in der Datei.'
      })
      const moved = (await readCanvas()).nodes.find((node) => node.id === 'n3')

      const standing = await nodeCenter('n3')
      const outside = (await readFile(canvasFile, 'utf8')).replace('Eins', 'Von außen geändert')
      await writeFile(canvasFile, outside)
      await waitUntil(
        () =>
          inPage(() =>
            document.querySelector('.vue-flow__node[data-id="n1"]')?.textContent.includes('Von außen geändert')
          ),
        { timeout: 5000, timeoutMsg: 'Der von außen geänderte Text erscheint nicht.' }
      )
      const after = await nodeCenter('n3')
      expect(Math.abs(after.x - standing.x)).toBeLessThan(3)
      expect(Math.abs(after.y - standing.y)).toBeLessThan(3)
      expect((await readCanvas()).nodes.find((node) => node.id === 'n3').x).toBe(moved.x)
    } finally {
      await writeFile(canvasFile, canvasPlan)
    }
  })

  test('Canvas: mehrere Dateiknoten zeigen alle ihre Vorschau (technik/122)', async () => {
    const board = join(project, 'vorschau.canvas')
    const names = ['vorschau-1.md', 'vorschau-2.md', 'vorschau-3.md']
    const node = (index) =>
      `{"id":"f${index + 1}","type":"file","file":"${names[index]}","x":${index * 420},"y":0,"width":400,"height":300}`
    try {
      await Promise.all(
        names.map((name, index) => writeFile(join(project, name), `Inhalt der Vorschau ${index + 1}\n`))
      )
      await writeFile(board, `{"nodes":[${names.map((_, index) => node(index)).join(',')}],"edges":[]}`)
      await openProject()
      await host.window.resizeContent(projectName, 1008, 655)
      await explorerRow('vorschau.canvas').click()
      await expect(find('.canvas-view')).toBeVisible()
      await expect(find('.vue-flow__node[data-id="f3"]')).toBeVisible()
      // Das erste Einpassen läuft nach dem Zeichnen; gemeldet werden die Dateien im Ausschnitt.
      await pause(1000)
      // Der Hauptprozess meldet je Datei ein eigenes Ereignis; am Ende zeigt jeder Knoten seine Vorschau.
      for (const [index] of names.entries()) {
        await expect(find(`.vue-flow__node[data-id="f${index + 1}"] .file-body`)).toHaveText(
          `Inhalt der Vorschau ${index + 1}`,
          innerText
        )
      }
    } finally {
      for (const file of [board, ...names.map((name) => join(project, name))]) await rm(file, { force: true })
    }
  })

  test('Canvas: Doppelklick legt einen Textknoten mit Fokus an, Ziehen vom Griff legt eine Kante an', async () => {
    try {
      await openCanvas()
      // Eine freie Stelle der Fläche: dort liegt weder ein Knoten noch eine Leiste. Mit `room` ist
      // auch rundherum Platz für einen neuen Knoten, der dann nicht an den Griff von n3 stößt:
      // Sonst gewänne er beim Ziehen unten gegen den Griff (Knoten unter dem Zeiger, 5300671).
      const freeSpot = (room = false) =>
        inPage((room) => {
          const pane = document.querySelector('.vue-flow__pane').getBoundingClientRect()
          const cx = pane.x + pane.width / 2
          const cy = pane.y + pane.height / 2
          const around = room ? [-80, 0, 100, 220].flatMap((ox) => [-50, 0, 50, 110].map((oy) => [ox, oy])) : [[0, 0]]
          const isPane = (x, y) => document.elementFromPoint(x, y)?.classList.contains('vue-flow__pane')
          for (const [dx, dy] of [
            [0, 150],
            [0, -150],
            [250, 100],
            [-250, 100],
            [250, -100],
            [-250, -100],
            [-250, 0],
            [250, 0]
          ]) {
            if (around.every(([ox, oy]) => isPane(cx + dx + ox, cy + dy + oy))) return { x: dx, y: dy }
          }
          return null
        }, room)
      const free = await freeSpot(true)
      expect(free).not.toBeNull()
      // Versatz zur Mitte der Fläche wie bei WebdriverIO.
      await find('.vue-flow__pane').dblclick({ position: await fromCenter(find('.vue-flow__pane'), free) })
      await expect(find('.canvas-view textarea')).toBeFocused()
      await keys('Neuer Knoten')
      await keys(Key.Escape)
      await waitUntil(async () => (await readFile(canvasFile, 'utf8')).includes('Neuer Knoten'), {
        timeout: 3000,
        timeoutMsg: 'Der Text des neuen Knotens steht nicht in der Datei.'
      })
      expect((await readCanvas()).nodes).toHaveLength(4)

      // Vom rechten Griff an n3 auf die Mitte von n2. Erst die Auswahl aufheben:
      // Im schmalen Fenster bricht die Stilleiste um und verdeckt sonst n2.
      const blank = await freeSpot()
      expect(blank).not.toBeNull()
      await find('.vue-flow__pane').click({ position: await fromCenter(find('.vue-flow__pane'), blank) })
      await expect(find('.canvas-bars select')).not.toBeAttached()
      const handle = await inPage(() => {
        const box = document
          .querySelector('.vue-flow__node[data-id="n3"] .vue-flow__handle-right')
          .getBoundingClientRect()
        return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
      })
      // Die Mitte von n2, oder, liegt der neue Knoten oder eine Leiste darüber, die nächste Stelle, an der n2 obenauf liegt.
      const topmostPoint = (nodeId) =>
        inPage((nodeId) => {
          const box = document.querySelector(`.vue-flow__node[data-id="${nodeId}"]`).getBoundingClientRect()
          const cx = box.x + box.width / 2
          const cy = box.y + box.height / 2
          const points = [[cx, cy]]
          for (let step = 0.1; step < 0.5; step += 0.1) {
            for (const sx of [-1, 0, 1])
              for (const sy of [-1, 0, 1]) points.push([cx + sx * step * box.width, cy + sy * step * box.height])
          }
          const top = points.find(
            ([x, y]) => document.elementFromPoint(x, y)?.closest('.vue-flow__node')?.dataset.id === nodeId
          )
          return top && { x: Math.round(top[0]), y: Math.round(top[1]) }
        }, nodeId)
      expect(await topmostPoint('n2')).toBeTruthy()
      await pointer.move(handle.x - 30, handle.y)
      await pointer.move(handle.x, handle.y, { duration: 100 })
      await pointer.down()
      await pointer.move(handle.x + 30, handle.y - 10, { duration: 100 })
      // Erst jetzt das Ziel: Das Ziehen wählt n3, und dessen Stilleiste kann über n2 liegen.
      const target = await topmostPoint('n2')
      expect(target).toBeTruthy()
      await pointer.move(target.x, target.y, { duration: 300 })
      await pointer.up()
      await waitUntil(async () => ((await readCanvas()).edges ?? []).length === 1, {
        timeout: 3000,
        timeoutMsg: 'Die Kante steht nicht in der Datei.'
      })
      const [edge] = (await readCanvas()).edges
      expect(edge.fromNode).toBe('n3')
      expect(edge.toNode).toBe('n2')

      // Das Ende der Kante von n2 auf die Mitte von n1 umhängen: id und Anfang bleiben.
      // Ein Klick auf die freie Fläche hebt die Auswahl auf, damit die Stilleiste das Ende nicht verdeckt.
      const empty = await freeSpot()
      expect(empty).not.toBeNull()
      await find('.vue-flow__pane').click({ position: await fromCenter(find('.vue-flow__pane'), empty) })
      await expect(find('.canvas-bars select')).not.toBeAttached()
      const end = await inPage((edgeId) => {
        const circle = document.querySelector(`.vue-flow__edge[data-id="${edgeId}"] .vue-flow__edgeupdater-target`)
        if (!circle) return null
        const box = circle.getBoundingClientRect()
        const x = Math.round(box.x + box.width / 2)
        const y = Math.round(box.y + box.height / 2)
        const top = document.elementFromPoint(x, y)
        return { x, y, covered: top === circle ? '' : `${top?.tagName} ${top?.getAttribute('class')}` }
      }, edge.id)
      expect(end).not.toBeNull()
      expect(end.covered).toBe('')
      const other = await nodeCenter('n1')
      await pointer.move(end.x, end.y)
      await pointer.down()
      await pointer.move(end.x - 20, end.y - 20, { duration: 100 })
      await pointer.move(other.x, other.y, { duration: 300 })
      await pointer.up()
      await waitUntil(async () => (await readCanvas()).edges?.[0]?.toNode === 'n1', {
        timeout: 3000,
        timeoutMsg: 'Die umgehängte Kante steht nicht in der Datei.'
      })
      const edges = (await readCanvas()).edges
      expect(edges).toHaveLength(1)
      expect(edges[0]).toMatchObject({ id: edge.id, fromNode: 'n3', fromSide: edge.fromSide, toNode: 'n1' })
    } finally {
      await writeFile(canvasFile, canvasPlan)
    }
  })

  test('nutzt für Markdown die ganze Breite, auch schmal und mit Front Matter', async () => {
    const file = join(project, 'breit.md')
    const long = 'Ein langer Absatz, der ohne Lesebreite über die ganze Vorschau laufen soll. '.repeat(8)
    await writeFile(
      file,
      [
        '---',
        'titel: Breite',
        '---',
        '',
        '# Überschrift',
        '',
        long,
        '',
        '- Punkt eins',
        '- Punkt zwei',
        '',
        '| A | B |',
        '| - | - |',
        '| 1 | 2 |',
        '',
        '```ts',
        'const x = 1',
        '```',
        ''
      ].join('\n')
    )
    /** Breiten von Artikel, Inhaltsbereich und den Blöcken darin. */
    const widths = () =>
      inPage(() => {
        const body = document.querySelector('[aria-label="Inhalt der Datei"]')
        const article = body.querySelector('article')
        const width = (selector) => Math.round(article.querySelector(selector).getBoundingClientRect().width)
        const style = getComputedStyle(article)
        const inner = article.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        return {
          fills: article.getBoundingClientRect().width >= body.clientWidth - 2,
          inner: Math.round(inner),
          heading: width('h1'),
          paragraph: width('p'),
          list: width('ul'),
          code: width('pre')
        }
      })
    const expectFullWidth = async () => {
      const seen = await widths()
      expect(seen.fills).toBe(true)
      for (const key of ['heading', 'paragraph', 'list', 'code']) {
        expect(Math.abs(seen[key] - seen.inner)).toBeLessThanOrEqual(2)
      }
    }
    try {
      await openProject()
      await explorerRow('breit.md').click()
      await expect(find('article h1', preview())).toHaveText('Überschrift', innerText)
      // Das Front Matter steht nicht als Fließtext im Artikel.
      await expect(find('article', preview())).not.toContainText('titel: Breite\n# ', innerText)
      await expectFullWidth()

      await host.viewport.set(650, 760)
      await waitUntil(async () => (await widths()).inner < 600)
      await expectFullWidth()
    } finally {
      await host.viewport.clear()
      await rm(file, { force: true })
    }
  })

  test('bricht lange Inhalte in Markdown-Tabellen um', async () => {
    const file = 'breite-tabelle.md'
    const path = join(project, file)
    const value = 'langer-pfad/'.repeat(55)
    await writeFile(path, `| Pfad | Inhalt |\n| --- | --- |\n| Quelle | \`${value}\` |\n`)
    try {
      await openProject()
      await explorerRow(file).click()
      const cell = find('.file-preview article td:last-child')
      await expect(cell).toHaveText(value, innerText)
      expect(
        await inPage(() => {
          const cell = document.querySelector('.file-preview article td:last-child')
          const table = cell.closest('table')
          const body = table.closest('.body')
          return (
            cell.scrollWidth <= cell.clientWidth + 1 &&
            table.scrollWidth <= table.clientWidth + 1 &&
            body.scrollWidth <= body.clientWidth + 1
          )
        })
      ).toBe(true)
    } finally {
      await rm(path, { force: true })
    }
  })
})
