// Job 04 „Projektdateien lesen und ändern“, Use Case 3 (job.md). Die Canvas schreibt der Hauptprozess
// in `plan.canvas` oder in ein Board der Bibliothek; die Änderung von außen schreibt die Journey selbst, der Dateiwächter ist echt.
// Knoten, Griffe und Fläche von Vue Flow haben keine zugänglichen Namen: Die Journey zeigt mit der Maus
// auf Stellen, die sie im Fenster misst.
import { readFile, writeFile } from 'node:fs/promises'
import { canvasPlan } from '../../fixtures/fixtures.mjs'
import { Key, byRole, expect, find, findAll, fromCenter, inPage, keys, pointer, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import { useStartState, fileRow, inProject, read, showFiles } from './ausgangslage.mjs'

const canvasFile = inProject('plan.canvas')
const readCanvas = async () => JSON.parse(await readFile(canvasFile, 'utf8'))
const nodeInFile = async (id) => (await readCanvas()).nodes.find((node) => node.id === id)

// ohne Namen: Ein Knoten der Canvas hat keinen zugänglichen Namen, nur seine ID bei Vue Flow.
const canvasNode = (id) => find(`.vue-flow__node[data-id="${id}"]`)
// ohne Namen: Die freie Fläche der Canvas hat keinen zugänglichen Namen.
const pane = () => find('.vue-flow__pane')
// ohne Namen: Das Textfeld eines neuen Knotens hat keinen zugänglichen Namen.
const nodeText = () => find('.canvas-view textarea')
// ohne Namen: Die Stilleiste eines gewählten Knotens hat keinen zugänglichen Namen.
const styleBar = () => find('.canvas-bars select')

/** Die Mitte eines Knotens in Koordinaten des Fensters. */
const nodeCenter = (id) =>
  inPage((nodeId) => {
    // ohne Namen: Knoten und Griffe von Vue Flow haben keinen Namen.
    const box = document.querySelector(`.vue-flow__node[data-id="${nodeId}"]`).getBoundingClientRect()
    return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
  }, id)

/**
 * Eine freie Stelle der Fläche, als Versatz zu ihrer Mitte: dort liegt weder ein Knoten noch eine Leiste.
 * Mit `room` ist auch rundherum Platz für einen neuen Knoten, der dann nicht an den Griff von n3 stößt.
 */
const freeSpot = (room = false) =>
  inPage((room) => {
    // ohne Namen: Die Fläche von Vue Flow hat keinen Namen.
    const box = document.querySelector('.vue-flow__pane').getBoundingClientRect()
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    const around = room ? [-80, 0, 100, 220].flatMap((ox) => [-50, 0, 50, 110].map((oy) => [ox, oy])) : [[0, 0]]
    const isPane = (x, y) => document.elementFromPoint(x, y)?.classList.contains('vue-flow__pane')
    const offsets = [
      [0, 150],
      [0, -150],
      [250, 100],
      [-250, 100],
      [250, -100],
      [-250, -100],
      [-250, 0],
      [250, 0]
    ]
    const found = offsets.find(([dx, dy]) => around.every(([ox, oy]) => isPane(cx + dx + ox, cy + dy + oy)))
    return found && { x: found[0], y: found[1] }
  }, room)

/** Die Mitte von `nodeId`, oder die nächste Stelle, an der der Knoten obenauf liegt. */
const topmostPoint = (nodeId) =>
  inPage((nodeId) => {
    // ohne Namen: Knoten und Griffe von Vue Flow haben keinen Namen.
    const box = document.querySelector(`.vue-flow__node[data-id="${nodeId}"]`).getBoundingClientRect()
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    const points = [[cx, cy]]
    for (let step = 0.1; step < 0.5; step += 0.1) {
      for (const sx of [-1, 0, 1])
        for (const sy of [-1, 0, 1]) points.push([cx + sx * step * box.width, cy + sy * step * box.height])
    }
    const top = points.find(
      // ohne Namen: Knoten und Griffe von Vue Flow haben keinen Namen.
      ([x, y]) => document.elementFromPoint(x, y)?.closest('.vue-flow__node')?.dataset.id === nodeId
    )
    return top && { x: Math.round(top[0]), y: Math.round(top[1]) }
  }, nodeId)

/** Der rechte Griff eines Knotens, an dem eine Kante beginnt. */
const rightHandle = (id) =>
  inPage((nodeId) => {
    const box = document
      // ohne Namen: Knoten und Griffe von Vue Flow haben keinen Namen.
      .querySelector(`.vue-flow__node[data-id="${nodeId}"] .vue-flow__handle-right`)
      .getBoundingClientRect()
    return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
  }, id)

/** Ein Klick auf die freie Fläche hebt die Auswahl auf; im schmalen Fenster verdeckt die Stilleiste sonst n2. */
async function clearSelection() {
  await pane().click({ position: await fromCenter(pane(), await freeSpot()) })
  await expect(styleBar()).not.toBeAttached()
}

nordlicht(({ openProject }) => {
  test.describe('Projektdateien lesen und ändern › Canvas bearbeiten', () => {
    const { resizeContent, releaseAfter, track } = useStartState()

    test('Verschobener Knoten, neuer Textknoten und Kante stehen in plan.canvas; eine Änderung von außen erscheint, ohne dass etwas springt', async () => {
      let moved
      let standing
      await test.step('Umgebung Nordlicht öffnen, plan.canvas öffnen', async () => {
        releaseAfter(() => writeFile(canvasFile, canvasPlan))
        await openProject()
        // So klein wie im CI-Runner: Dort bricht die Stilleiste um, und Ziehen nahe am Rand schiebt den Ausschnitt.
        await resizeContent(1008, 655)
        await showFiles()
        await fileRow('plan.canvas').click()
        await expect(canvasNode('n3')).toBeVisible()
        // Das erste Einpassen läuft nach dem Zeichnen; erst danach stehen die Knoten still.
        let last
        await expect
          .poll(
            async () => {
              const now = JSON.stringify(await nodeCenter('n3'))
              const still = now === last
              last = now
              return still
            },
            { intervals: [300] }
          )
          .toBe(true)
      })

      await test.step('Knoten „Drei“ nach rechts oben ziehen', async () => {
        const before = await nodeInFile('n3')
        const at = await nodeCenter('n3')
        // Nach oben: n3 liegt unten, Ziehen zum unteren Rand würde den Ausschnitt mitschieben.
        await pointer.move(at.x, at.y)
        await pointer.down()
        await pointer.move(at.x + 20, at.y - 10, { duration: 100 })
        await pointer.move(at.x + 80, at.y - 40, { duration: 200 })
        await pointer.up()
        await expect.poll(async () => (await nodeInFile('n3')).x).toBeGreaterThan(before.x)
        moved = await nodeInFile('n3')
      })

      await test.step('Doppelklick auf die freie Fläche', async () => {
        const free = await freeSpot(true)
        await pane().dblclick({ position: await fromCenter(pane(), free) })
        await expect(nodeText()).toBeFocused()
      })

      await test.step('„Neuer Knoten“ tippen, Esc', async () => {
        await keys('Neuer Knoten')
        await keys(Key.Escape)
        await expect
          .poll(async () => (await readCanvas()).nodes.map(({ text }) => text))
          .toEqual(['Eins', 'Zwei', 'Drei', 'Neuer Knoten'])
      })

      await test.step('Vom rechten Griff an „Drei“ auf „Zwei“ ziehen', async () => {
        await clearSelection()
        const handle = await rightHandle('n3')
        await pointer.move(handle.x - 30, handle.y)
        await pointer.move(handle.x, handle.y, { duration: 100 })
        await pointer.down()
        await pointer.move(handle.x + 30, handle.y - 10, { duration: 100 })
        // Erst jetzt das Ziel: Das Ziehen wählt n3, und dessen Stilleiste kann über n2 liegen.
        const target = await topmostPoint('n2')
        await pointer.move(target.x, target.y, { duration: 300 })
        await pointer.up()
        await expect
          .poll(async () => ((await readCanvas()).edges ?? []).map(({ fromNode, toNode }) => `${fromNode}→${toNode}`))
          .toEqual(['n3→n2'])
      })

      await test.step('Die Datei ändert sich von außen: „Eins“ heißt jetzt „Von außen geändert“', async () => {
        standing = await nodeCenter('n3')
        await writeFile(canvasFile, (await readFile(canvasFile, 'utf8')).replace('Eins', 'Von außen geändert'))
        await expect(canvasNode('n1')).toContainText('Von außen geändert')
      })

      await test.step('„Drei“ steht, wo er stand, auch in der Datei', async () => {
        const after = await nodeCenter('n3')
        expect({
          still: Math.abs(after.x - standing.x) < 3 && Math.abs(after.y - standing.y) < 3,
          x: (await nodeInFile('n3')).x
        }).toEqual({ still: true, x: moved.x })
      })
    })

    test('Ein Board der Bibliothek behält Gruppe und Strich; als Vorlage gesichert, beginnt ein neues Board mit demselben Strich', async () => {
      const editor = (name) => byRole('region', name)
      const createDialog = () => byRole('dialog', 'Neues Whiteboard')
      const plus = () => byRole('button', 'Neues Whiteboard …')
      const groupDialog = () => byRole('dialog', 'Neue Gruppe')
      const templateDialog = () => byRole('dialog', 'Als Vorlage sichern')
      const listed = (name) => byRole('listitem', name)
      const strokesOf = async (path) => JSON.parse(await read(path)).metadata?.minimap?.strokes ?? []
      const sketch = 'Whiteboards/Skizze.canvas'
      let drawn

      await test.step('Umgebung Nordlicht öffnen, Ribbon „Whiteboards“: Die Übersicht zeigt „plan“', async () => {
        track('Whiteboards')
        track('.minimap/whiteboards')
        await openProject()
        await sidebarTab('whiteboards').click()
        await expect(byRole('button', 'plan · Ohne Gruppe')).toBeVisible()
      })

      await test.step('„Neue Gruppe“, „Planung“: Sie steht in der Seitenleiste, ohne Board', async () => {
        await byRole('button', 'Neue Gruppe').click()
        await byRole('textbox', 'Name', groupDialog()).fill('Planung')
        await byRole('button', 'Erstellen', groupDialog()).click()
        await expect(listed('Planung, 0 Whiteboards')).toBeVisible()
      })

      await test.step('„Neues Whiteboard“, „Skizze“, die Gruppe steht schon da: Der Editor zeigt es leer', async () => {
        await byRole('button', 'Neues Whiteboard', byRole('region', 'Planung')).click()
        await byRole('textbox', 'Name', createDialog()).fill('Skizze')
        await expect(byRole('combobox', 'Gruppe', createDialog()).locator('option:checked')).toHaveText('Planung')
        await byRole('button', 'Erstellen Enter', createDialog()).click()
        await expect(editor('Skizze')).toBeVisible()
        await expect(byRole('button', 'Rückgängig', editor('Skizze'))).toBeDisabled()
      })

      await test.step('P, einen Strich ziehen: Er steht in der Datei', async () => {
        await keys('p')
        await pointer.moveTo(editor('Skizze'), { x: -60, y: 40 })
        await pointer.down()
        await pointer.moveBy(160, 40, { duration: 80 })
        await pointer.up()
        await expect.poll(() => strokesOf(sketch)).toHaveLength(1)
        drawn = (await strokesOf(sketch))[0].points
      })

      await test.step('M, den Strich mit Enter wählen, Pfeil rechts: 10 weiter rechts in der Datei', async () => {
        await keys('m')
        const stroke = byRole('button', 'Strich 1 von 1 · Stift')
        await stroke.focus()
        await keys(Key.Enter)
        await expect(stroke).toHaveAttribute('aria-pressed', 'true')
        await keys(Key.ArrowRight)
        const moved = drawn.map((value, at) => (at % 2 ? value : Math.round((value + 10) * 10) / 10))
        await expect.poll(async () => (await strokesOf(sketch))[0].points).toEqual(moved)
      })

      await test.step('„Alle Whiteboards“: Die Kachel nennt die Gruppe', async () => {
        await listed('Alle Whiteboards').click()
        await expect(byRole('button', 'Skizze · Planung')).toBeVisible()
      })

      await test.step('Rechtsklick, „Als Vorlage sichern …“, „Ablauf“: Sie steht unter „Vorlagen“', async () => {
        await byRole('button', 'Skizze · Planung').click({ button: 'right' })
        await byRole('menuitem', 'Als Vorlage sichern …').click()
        await byRole('textbox', 'Name', templateDialog()).fill('Ablauf')
        await byRole('button', 'Sichern Enter', templateDialog()).click()
        await expect(templateDialog()).toHaveCount(0)
        await listed('Vorlagen').click()
        await expect(byRole('button', 'Ablauf')).toBeVisible()
      })

      await test.step('Rechtsklick, „Verwenden …“, „Zweite“: Der Editor zeigt den Strich', async () => {
        await byRole('button', 'Ablauf').click({ button: 'right' })
        await byRole('menuitem', 'Verwenden …').click()
        await byRole('textbox', 'Name', createDialog()).fill('Zweite')
        await byRole('button', 'Erstellen Enter', createDialog()).click()
        // ohne Namen: Die Striche sind für Vorleser ausgeblendet.
        await expect(findAll('.ink-layer path', editor('Zweite'))).toHaveCount(1)
      })

      await test.step('Beide Dateien haben denselben Strich', async () => {
        const [first] = await strokesOf(sketch)
        const [second] = await strokesOf('Whiteboards/Zweite.canvas')
        expect(second.points).toEqual(first.points)
      })

      await test.step('Plus der Seitenleiste, Esc: Der Fokus steht wieder auf dem Plus', async () => {
        await plus().click()
        await expect(byRole('textbox', 'Name', createDialog())).toBeFocused()
        await keys(Key.Escape)
        await expect(createDialog()).toHaveCount(0)
        await expect(plus()).toBeFocused()
      })

      await test.step('Plus der Seitenleiste, „Dritte“, P: Der Stift ist an, ohne Klick auf die Fläche', async () => {
        await plus().click()
        await byRole('textbox', 'Name', createDialog()).fill('Dritte')
        await byRole('button', 'Erstellen Enter', createDialog()).click()
        await expect(byRole('button', 'Rückgängig', editor('Dritte'))).toBeDisabled()
        await keys('p')
        await expect(byRole('button', 'Zeichnen', editor('Dritte'))).toHaveAttribute('aria-pressed', 'true')
      })
    })
  })
})
