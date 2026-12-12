import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import {
  expect,
  find,
  findAll,
  inPage,
  innerText,
  pause,
  pointer,
  releaseInput,
  test,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { project, goTo, sidebarTab, treeRow, menuOf, chooseInEntryMenu, restoreMenus } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { openInWorkspace } from './support/workspace-fields.mjs'

nordlicht(({ openProject }) => {
  test.describe('Feld an der Kopfzeile verschieben (app-rahmen/40)', () => {
    const second = 'verschieben-zwei.md'
    const third = 'verschieben-drei.md'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const pane = (id) => `section[data-pane="${id}"]`
    /** Der Griff eines Feldes mit Datei: die Beschriftung in der Kopfzeile, keiner der Knöpfe. */
    const fileHandle = (id) => find(`${pane(id)} .file-label`)
    const order = () =>
      inPage(() => [...document.querySelectorAll('section.field')].map((field) => field.getAttribute('data-pane')))
    /** Die IDs der Felder in Lesereihenfolge beim Start: Jedes Fenster zählt sie weiter, sie sind nicht fest. */
    const f = { a: '', b: '', c: '' }
    const near = (a, b) => Math.abs(a - b) <= 2

    /** Der Hauptbereich und jedes Feld nach seiner ID, gerundet. */
    const boxes = () =>
      inPage(() => {
        const box = (element) => {
          const rect = element.getBoundingClientRect()
          return {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height)
          }
        }
        return {
          area: box(document.querySelector('.arrangement')),
          fields: Object.fromEntries(
            [...document.querySelectorAll('section.field')].map((field) => [
              field.getAttribute('data-pane'),
              {
                ...box(field),
                active: field.classList.contains('active'),
                hidden: getComputedStyle(field).visibility === 'hidden'
              }
            ])
          )
        }
      })

    /** Drei Felder: README links (p1), rechts oben die zweite Datei (p2) und unten die dritte (p3, aktiv). */
    async function openThreeFields() {
      await openProject()
      await fileRow('README.md').click()
      try {
        await menuOf(fileRow(second))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(findAll('section.field')).toHaveCount(2)
        await menuOf(fileRow(third))
        await chooseInEntryMenu('Darunter öffnen')
        await expect(findAll('section.field')).toHaveCount(3)
      } finally {
        await restoreMenus()
      }
      ;[f.a, f.b, f.c] = await order()
    }

    /** Beginnt, das Feld `id` an seiner Kopfzeile zu ziehen, und bleibt über der Stelle stehen. */
    async function dragFieldTo(handle, x, y) {
      await pointer.moveTo(handle)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(Math.round(x), Math.round(y))
      await pause(150)
    }

    /** Eine Stelle in der Randzone `side` des Feldes `id`: innerhalb des Viertels, fern vom äußeren Streifen. */
    async function zoneOf(id, side) {
      const {
        fields: { [id]: box }
      } = await boxes()
      return {
        top: [box.x + box.width / 2, box.y + 40],
        bottom: [box.x + box.width / 2, box.y + box.height - 40],
        left: [box.x + 40, box.y + box.height / 2],
        right: [box.x + box.width - 40, box.y + box.height / 2],
        middle: [box.x + box.width / 2, box.y + box.height / 2]
      }[side]
    }

    test.beforeAll(async () => {
      await writeFile(join(project, second), 'zwei')
      await writeFile(join(project, third), 'drei')
    })

    test.afterAll(async () => {
      await rm(join(project, second), { force: true })
      await rm(join(project, third), { force: true })
    })

    test('Kopfzeile auf die Randzone eines Feldes ziehen: Das Feld wandert, der alte Platz geht an den Nachbarn', async () => {
      await openThreeFields()
      // Dasselbe Feld, nur umgehängt: Dieses Element darf nach dem Verschieben nicht neu entstanden sein.
      await inPage((id) => {
        document.querySelector(`section[data-pane="${id}"] .file-preview`).keptElement = true
      }, f.c)
      const [x, y] = await zoneOf(f.a, 'top')
      await dragFieldTo(fileHandle(f.c), x, y)
      // Nur die anderen Felder zeigen ihre Randzonen; die Vorschau liegt über der Zone, geteilt wird erst beim Loslassen.
      await expect(find(`${pane(f.a)} .drop-zones`)).toBeVisible()
      await expect(find(`${pane(f.b)} .drop-zones`)).toBeAttached()
      await expect(find(`${pane(f.c)} .drop-zones`)).not.toBeAttached()
      await expect(find(`.zone-target[data-preview-pane="${f.a}"][data-target="top"]`)).toBeVisible()
      expect(await order()).toEqual([f.a, f.b, f.c])
      await releaseInput()

      await waitUntil(async () => (await order()).join() === [f.c, f.a, f.b].join())
      const { area, fields } = await boxes()
      // p3 liegt über p1 in der linken Spalte; p2, der Nachbar des alten Platzes, hat jetzt die ganze Höhe.
      expect(near(fields.p3.x, fields.p1.x) && near(fields.p3.width, fields.p1.width)).toBe(true)
      expect(near(fields.p3.y + fields.p3.height, fields.p1.y)).toBe(true)
      expect(near(fields.p2.height, area.height)).toBe(true)
      expect(fields.p3.active).toBe(true)
      await expect(find(`${pane(f.c)} .file-preview h1`)).toContainText(third, innerText)
      expect(
        await inPage(
          (id) => document.querySelector(`section[data-pane="${id}"] .file-preview`).keptElement === true,
          f.c
        )
      ).toBe(true)
      // Danach liegen keine Randzonen mehr über den Feldern.
      await expect(find('.drop-zones')).not.toBeAttached()
    })

    test('an den äußeren Rand: Spalte über die ganze Höhe, Zeile über die ganze Breite; der alte Platz geht an den Nachbarn', async () => {
      await openThreeFields()
      // Links außen: p3 wird zur Spalte über die ganze Höhe.
      let { area } = await boxes()
      await dragFieldTo(fileHandle(f.c), area.x + 10, area.y + area.height / 2)
      await expect(find('.edge-target[data-target="outer-left"]')).toBeVisible()
      await releaseInput()
      await waitUntil(async () => (await order()).join() === [f.c, f.a, f.b].join())
      let now = await boxes()
      expect(near(now.fields.p3.height, now.area.height) && near(now.fields.p3.x, now.area.x)).toBe(true)
      expect(near(now.fields.p3.width * 3, now.area.width)).toBe(true)
      // p2 füllt, wo p3 war; p1 und p2 teilen sich den Rest, nebeneinander.
      expect(near(now.fields.p2.height, now.area.height)).toBe(true)

      // Unten außen: p1 wird zur Zeile über die ganze Breite.
      ;({ area } = now)
      await dragFieldTo(fileHandle(f.a), area.x + area.width / 2, area.y + area.height - 10)
      await expect(find('.edge-target[data-target="outer-bottom"]')).toBeVisible()
      await releaseInput()
      await waitUntil(async () => (await order()).join() === [f.c, f.b, f.a].join())
      now = await boxes()
      expect(near(now.fields.p1.width, now.area.width)).toBe(true)
      expect(near(now.fields.p1.y + now.fields.p1.height, now.area.y + now.area.height)).toBe(true)
      expect(near(now.fields.p2.y + now.fields.p2.height, now.fields.p1.y)).toBe(true)
      await expect(find(`${pane(f.a)} .file-preview h1`)).toContainText('README', innerText)
    })

    test('Loslassen in der Mitte eines Feldes, am eigenen Platz oder außerhalb ändert nichts; das Feld tauscht nicht', async () => {
      await openThreeFields()
      const before = await boxes()
      // Mitte von p1: keine Zone, keine Vorschau, kein Tauschen.
      const [mx, my] = await zoneOf(f.a, 'middle')
      await dragFieldTo(fileHandle(f.c), mx, my)
      await expect(find('.zone-target')).not.toBeAttached()
      await releaseInput()
      await pause(200)
      expect(await order()).toEqual([f.a, f.b, f.c])
      expect(await boxes()).toEqual(before)

      // Außerhalb des Hauptbereichs, über der Seitenleiste.
      await dragFieldTo(fileHandle(f.c), before.area.x - 60, before.area.y + 200)
      await releaseInput()
      await pause(200)
      expect(await order()).toEqual([f.a, f.b, f.c])
      expect(await boxes()).toEqual(before)

      // An die Randzone, an der es ohnehin liegt (p3 unter p2): nichts ändert sich.
      const [bx, by] = await zoneOf(f.b, 'bottom')
      await dragFieldTo(fileHandle(f.c), bx, by)
      await releaseInput()
      await pause(200)
      expect(await order()).toEqual([f.a, f.b, f.c])
      expect(await boxes()).toEqual(before)
      await expect(find('.drop-zones')).not.toBeAttached()
    })

    test('die Knöpfe der Kopfzeile starten kein Ziehen', async () => {
      await openThreeFields()
      const button = find(`${pane(f.c)} button.maximize-pane`)
      await pointer.moveTo(button)
      await pointer.down()
      await pointer.moveBy(40, 0)
      await pointer.moveBy(40, 0)
      await pause(150)
      await expect(find('.drop-zones')).not.toBeAttached()
      await releaseInput()
      expect(await order()).toEqual([f.a, f.b, f.c])
      await expect(find(`${pane(f.c)} button[aria-label="Feld schließen"]`)).toBeVisible()
    })

    test('der Griff hat einen Namen; mit einem Feld gibt es keinen', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(findAll('section.field')).toHaveCount(1)
      ;[f.a] = await order()
      await expect(find(`${pane(f.a)} header[data-pane-handle]`)).not.toBeAttached()
      await goTo('splitRight')
      await expect(findAll('section.field')).toHaveCount(2)
      ;[f.a, f.b] = await order()
      const handle = find(`${pane(f.a)} header[data-pane-handle]`)
      await expect(handle).toHaveAttribute('draggable', 'true')
      await expect(handle).toHaveAttribute(
        'aria-label',
        'Feld verschieben: Kopfzeile auf den Rand eines anderen Feldes ziehen'
      )
      // Auch das leere Feld hat ihn.
      await expect(find(`${pane(f.b)} header[data-pane-handle]`)).toBeAttached()
    })

    test('Ziehen aus einem vergrößerten Feld stellt zuerst die Anordnung wieder her', async () => {
      await openThreeFields()
      await goTo('maximize')
      let now = await boxes()
      expect(now.fields.p1.hidden).toBe(true)
      expect(near(now.fields.p3.width, now.area.width)).toBe(true)
      await pointer.moveTo(fileHandle(f.c))
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pause(150)
      now = await boxes()
      expect(Object.values(now.fields).some(({ hidden }) => hidden)).toBe(false)
      await expect(find(`${pane(f.c)} button.maximize-pane`)).toHaveAttribute('aria-label', 'Vergrößern')
      const [x, y] = await zoneOf(f.a, 'top')
      await pointer.move(Math.round(x), Math.round(y))
      await pause(150)
      await releaseInput()
      await waitUntil(async () => (await order()).join() === [f.c, f.a, f.b].join())
    })

    test('eine Session im Terminal wandert, ohne sich neu aufzubauen', async () => {
      const agentsFile = join(e2eRoot, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
      const others = JSON.parse(agents).filter(({ sessionId }) => sessionId !== idOf(3))
      await writeFile(
        agentsFile,
        JSON.stringify([
          ...others,
          {
            sessionId: idOf(3),
            id: 'verschieben03',
            kind: 'background',
            status: 'idle',
            cwd: project,
            startedAt: Date.now()
          }
        ])
      )
      try {
        await openProject()
        await find('article.has-live').click()
        const terminal = find('.pane:not(.preview) .host')
        await expect(terminal).toBeVisible()
        await goTo('splitRight')
        await expect(findAll('section.field')).toHaveCount(2)
        ;[f.a, f.b] = await order()
        await inPage(() => {
          document.querySelector('.pane:not(.preview) .host').keptElement = true
        })
        // Das Terminal (p1) auf die Randzone unten des leeren Feldes rechts (p2) ziehen.
        const [x, y] = await zoneOf(f.b, 'bottom')
        await dragFieldTo(find(`${pane(f.a)} .identity`), x, y)
        await expect(find(`.zone-target[data-preview-pane="${f.b}"][data-target="bottom"]`)).toBeVisible()
        await releaseInput()
        await waitUntil(async () => (await order()).join() === [f.b, f.a].join())
        const { fields } = await boxes()
        expect(near(fields.p1.y, fields.p2.y + fields.p2.height)).toBe(true)
        await expect(terminal).toBeVisible()
        expect(await inPage(() => document.querySelector('.pane:not(.preview) .host').keptElement === true)).toBe(true)
        await expect(find(`${pane(f.a)} .pane:not(.preview) .host`)).toBeAttached()
      } finally {
        await writeFile(agentsFile, agents)
      }
    })
  })

  test.describe('Jede Session und Datei nur in einem Feld (app-rahmen/39)', () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const received = (attachId) => readFile(join(e2eRoot, `eingabe-${attachId}`), 'utf8')
    const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
    const tileOf = (title) => find(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const fields = () => findAll('section.field')
    const zone = (side) => find(`[data-zone="${side}"]`)
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const second = 'einmal-zwei.md'
    const third = 'einmal-drei.md'
    let agents

    /** Die Sessions 1 und 3 laufen im Hintergrund, 2 bleibt in einem fremden Terminal. */
    async function runInBackground() {
      const background = (number, id) => ({
        sessionId: idOf(number),
        id,
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      })
      const others = JSON.parse(agents).filter(({ sessionId }) => sessionId !== idOf(1) && sessionId !== idOf(3))
      await writeFile(agentsFile, JSON.stringify([...others, background(1, 'popup01'), background(3, 'popup03')]))
    }

    const attachStarted = (attachId) =>
      waitUntil(() =>
        received(attachId).then(
          () => true,
          () => false
        )
      )

    /** Beginnt, `row` zu ziehen, und bleibt über der Randzone des Feldes am Rand stehen. */
    async function dragToEdge(row, side) {
      const content = await inPage(() => {
        const { x, width } = document.querySelector('.content').getBoundingClientRect()
        return { x: Math.round(x), width: Math.round(width) }
      })
      const x = side === 'left' ? content.x + 80 : content.x + content.width - 80
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(x, 300)
      await pause(100)
    }

    /** Beginnt, `row` zu ziehen, und bleibt über dem äußeren Rand unten stehen. */
    async function dragToOuterBottom(row) {
      const area = await inPage(() => {
        const { x, y, width, height } = document.querySelector('.arrangement').getBoundingClientRect()
        return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }
      })
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(Math.round(area.x + area.width / 2), Math.round(area.y + area.height - 10))
      await pause(150)
    }

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      await writeFile(join(project, second), 'zwei')
      await writeFile(join(project, third), 'drei')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
      await rm(join(project, second), { force: true })
      await rm(join(project, third), { force: true })
    })

    test('Explorer: Eine Datei im Feld trägt „im Feld“, geht nur aufs Terminal und öffnet sich nicht zweimal', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(fields()).toHaveCount(1)
      // Eine Datei im Vollbild steht schon in einem Feld: mit dem Wort dazu, klickbar.
      await expect(fileRow('README.md')).not.toHaveAttribute('aria-disabled', 'true')
      await expect(fileRow('README.md')).toHaveAttribute('draggable', 'true')
      await expect(fileRow('README.md')).toContainText('· im Feld', innerText)
      await expect(fileRow(second)).toHaveAttribute('draggable', 'true')
      try {
        await menuOf(fileRow(second))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(fields()).toHaveCount(2)
        await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
        await expect(fileRow(second)).toContainText('· im Feld', innerText)

        // Ein Klick öffnet dasselbe Feld allein; die Anordnung bleibt erhalten.
        await fileRow('README.md').click()
        await expect(find('.item-detail .file-preview h1')).toContainText('README', innerText)
        await expect(fields()).toHaveCount(2)
        await sidebarTab('sessions').click()
        await find('button*=Workspace').click()
        await sidebarTab('explorer').click()
        await expect(find('section.field:nth-of-type(2) .file-preview h1')).toContainText(second, innerText)

        // Im Menü: „Feld aktivieren“, „daneben“ und „darunter“ aus, Einfügen und Pfad kopieren bleiben.
        const items = await menuOf(fileRow(second))
        expect(items.find(([label]) => label === 'Feld aktivieren')?.[1]).not.toBe(false)
        expect(items.find(([label]) => label === 'Rechts daneben öffnen')?.[1]).toBe(false)
        expect(items.find(([label]) => label === 'Darunter öffnen')?.[1]).toBe(false)
        expect(items.map(([label]) => label)).toEqual(expect.arrayContaining(['In Session einfügen', 'Pfad kopieren']))
        await chooseInEntryMenu('Feld aktivieren')
        await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
        await expect(fields()).toHaveCount(2)

        // Eine Datei, die in keinem Feld steht, bietet „Feld aktivieren“ nicht an.
        expect((await menuOf(fileRow(third))).map(([label]) => label)).not.toContain('Feld aktivieren')
      } finally {
        await restoreMenus()
      }
      await openInWorkspace(third)
      await expect(fields()).toHaveCount(3)
      await expect(find('section.field.active .file-preview h1')).toContainText(third, innerText)
      await expect(find('section.field:nth-of-type(1) .file-preview h1')).toContainText('README', innerText)
      await expect(fileRow(second)).toContainText('· im Feld', innerText)
      await expect(fileRow(third)).toContainText('· im Feld', innerText)
    })

    test('Session-Baum: Eine Session im Feld trägt „im Feld“ und bleibt klickbar; freie Sessions lassen sich an den Rand ziehen', async () => {
      await runInBackground()
      await openProject()
      await tileOf(sessionTitles.finished).click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await attachStarted('popup03')
      await sidebarTab('sessions').click()
      try {
        const inField = treeRow(sessionTitles.finished)
        await expect(inField).not.toHaveAttribute('aria-disabled', 'true')
        // Auch im Feld ziehbar: in die rechte Seitenleiste (b1958ccd).
        await expect(inField).toHaveAttribute('draggable', 'true')
        await expect(inField).toContainText('· im Feld', innerText)
        // Das Statuswort bleibt im Namen der Zeile.
        await expect(inField).toHaveAttribute('aria-label', /^Startseite entwerfen, .+, im Feld$/)
        const free = treeRow(sessionTitles.review)
        await expect(free).toHaveAttribute('draggable', 'true')

        // Eine freie Session an den Rand des Feldes ziehen: Vorschau erst darüber, geteilt wird beim Loslassen.
        await dragToEdge(free, 'right')
        await expect(zone('right')).toBeVisible()
        await expect(find('.zone-target[data-target="right"]')).toBeVisible()
        await expect(fields()).toHaveCount(1)
        await releaseInput()
        await expect(fields()).toHaveCount(2)
        await attachStarted('popup01')
        await expect(free).toHaveAttribute('draggable', 'true')
        await expect(free).toContainText('· im Feld', innerText)

        // Ein Klick zeigt die Session allein; der Workspace behält sein aktives Feld.
        await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
        await inField.click()
        await expect(find('.item-detail .pane')).toBeVisible()
        await expect(fields()).toHaveCount(2)
        await find('button*=Workspace').click()
        await expect(fields().nth(1)).toHaveClass(/\bactive\b/)

        // Die Session aus dem fremden Terminal an den äußeren Rand: eine neue Zeile über die ganze Breite.
        const reading = treeRow(sessionTitles.active)
        await dragToOuterBottom(reading)
        await expect(find('.outer[data-outer="bottom"]')).toBeAttached()
        await releaseInput()
        await expect(fields()).toHaveCount(3)
        await expect(find('.reading')).toBeVisible()
      } finally {
        await sidebarTab('explorer').click()
      }
    })
  })
})
