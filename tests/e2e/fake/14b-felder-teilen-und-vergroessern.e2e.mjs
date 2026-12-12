import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  Key,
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
  textOf,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { project, goTo, menuOf, chooseInEntryMenu, restoreMenus } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Felder teilen und schließen (app-rahmen/38)', () => {
    const second = 'feld-zwei.md'
    const third = 'feld-drei.md'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const fields = () => findAll('section.field')

    /** Hauptbereich, rollender Bereich und die Felder in ihrer Reihenfolge, gerundet. */
    const layoutBoxes = () =>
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
        const scroller = document.querySelector('.arrangement')
        return {
          area: box(scroller),
          scroll: {
            width: scroller.scrollWidth,
            height: scroller.scrollHeight,
            clientWidth: scroller.clientWidth,
            clientHeight: scroller.clientHeight
          },
          fields: [...document.querySelectorAll('section.field')].map((field) => ({
            ...box(field),
            active: field.classList.contains('active')
          }))
        }
      })
    const near = (a, b) => Math.abs(a - b) <= 2

    /** Zieht `row` an den äußeren Rand des Hauptbereichs, 10 px vor der Kante, und bleibt dort. */
    async function dragToOuterEdge(row, side) {
      const { area } = await layoutBoxes()
      const at = {
        right: [area.x + area.width - 10, area.y + area.height / 2],
        bottom: [area.x + area.width / 2, area.y + area.height - 10]
      }[side]
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      // Gleich die erste Bewegung an den Rand trifft den Streifen, auch beim ersten Ziehen.
      await pointer.move(Math.round(at[0]), Math.round(at[1]))
      await pause(150)
    }

    test.beforeAll(async () => {
      await writeFile(join(project, second), 'zwei')
      await writeFile(join(project, third), 'drei')
    })

    test.afterAll(async () => {
      await rm(join(project, second), { force: true })
      await rm(join(project, third), { force: true })
    })

    test('teilt in zwei Richtungen zu drei Feldern; ✕ gibt den Platz an den Nachbarn', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(fields()).toHaveCount(1)
      try {
        // „Rechts daneben öffnen“ im Menü der Datei: rechts ein neues, aktives Feld.
        expect((await menuOf(fileRow(second))).map(([label]) => label)).toEqual(
          expect.arrayContaining(['Rechts daneben öffnen', 'Darunter öffnen'])
        )
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(fields()).toHaveCount(2)
        // „Darunter öffnen“: unter dem aktiven Feld, also rechts unten.
        await menuOf(fileRow(third))
        await chooseInEntryMenu('Darunter öffnen')
        await expect(fields()).toHaveCount(3)
      } finally {
        await restoreMenus()
      }
      const {
        area,
        fields: [left, top, bottom]
      } = await layoutBoxes()
      expect(near(left.height, area.height) && near(left.x, area.x)).toBe(true)
      expect(near(top.x, left.x + left.width) && near(bottom.x, top.x)).toBe(true)
      expect(near(bottom.y, top.y + top.height)).toBe(true)
      expect(bottom.active).toBe(true)
      // Je Teilung ein Teiler: senkrecht zwischen den Spalten, waagerecht zwischen den Zeilen.
      await expect(
        find('[role="separator"][aria-orientation="vertical"][aria-label="Teiler zwischen den Feldern"]')
      ).toBeVisible()
      await expect(find('[role="separator"][aria-orientation="horizontal"]')).toBeVisible()
      await expect(find('section.field.active .file-preview h1')).toContainText(third, innerText)

      // ✕ des Feldes rechts oben: Sein Platz geht an das Feld darunter, das jetzt die ganze Höhe hat.
      await find(`section.field:nth-of-type(2) button[aria-label="Feld schließen"]`).click()
      await expect(fields()).toHaveCount(2)
      const after = await layoutBoxes()
      expect(near(after.fields[1].height, after.area.height)).toBe(true)
      await expect(find('section.field:nth-of-type(2) .file-preview h1')).toContainText(third, innerText)
      // Das letzte Feld bleibt im Vollbild, ohne ✕.
      await find(`section.field:nth-of-type(2) button[aria-label="Feld schließen"]`).click()
      await expect(fields()).toHaveCount(1)
      await expect(find('section.field button[aria-label="Feld schließen"]')).not.toBeAttached()
    })

    test('ein leeres Feld bietet Session, neue Session, neues Terminal und Datei; Abbrechen lässt es leer', async () => {
      await openProject()
      await fileRow('README.md').click()
      await goTo('splitRight')
      await expect(fields()).toHaveCount(2)
      const empty = () => find('section.field.active')
      await expect(find('h1=Leeres Feld', empty())).toBeVisible()
      await expect(findAll('.choices button', empty())).toHaveText([
        'Session oder Terminal wählen',
        'Neue Terminal-Session',
        'Neues Terminal',
        'Datei wählen'
      ])

      // Session oder Terminal wählen: das Raster-Popup für dieses Feld; Esc lässt das Feld leer.
      await find('button.choose-session', empty()).click()
      await expect(find('//*[@role="dialog"][.//h1[normalize-space(.)="In leerem Feld öffnen"]]')).toBeVisible()
      await keys(Key.Escape)
      await expect(find('//*[@role="dialog"][.//h1[normalize-space(.)="In leerem Feld öffnen"]]')).not.toBeAttached()
      await expect(find('h1=Leeres Feld', empty())).toBeVisible()

      // Datei wählen: die Dateisuche; die gewählte Datei kommt in dieses Feld.
      await find('button.choose-file', empty()).click()
      await expect(find('dialog.file-search input')).toBeFocused()
      await keys(Key.Escape)
      await expect(find('dialog.file-search')).not.toBeVisible()
      await expect(find('h1=Leeres Feld', empty())).toBeVisible()
      await find('button.choose-file', empty()).click()
      await keys('feld-zwei')
      await waitUntil(async () => (await textOf(find('dialog.file-search'))).includes(second))
      await keys(Key.Enter)
      await expect(find('section.field:nth-of-type(2) .file-preview h1')).toContainText(second, innerText)
      await expect(find('section.field:nth-of-type(1) .file-preview h1')).toContainText('README.md', innerText)
    })

    test('teilt mit Strg+Umschalt+D und U bis 13 Felder: Mindestgröße, der Hauptbereich rollt, das neue Feld ist zu sehen', async () => {
      await openProject()
      await fileRow('README.md').click()
      for (let count = 2; count <= 13; count++) {
        await goTo(count % 2 ? 'splitDown' : 'splitRight')
        await expect(fields()).toHaveCount(count)
      }
      const { area, scroll, fields: boxes } = await layoutBoxes()
      // Keine Grenze für die Zahl; keins kleiner als 240 × 160 px.
      expect(boxes).toHaveLength(13)
      for (const box of boxes) {
        expect(box.width).toBeGreaterThanOrEqual(239)
        expect(box.height).toBeGreaterThanOrEqual(159)
      }
      // Sieben Spalten zu 240 px brauchen mehr Platz, als da ist: Die Anordnung wird breiter und rollt.
      if (area.width < 7 * 240) expect(scroll.width).toBeGreaterThan(scroll.clientWidth)
      // Das neue, aktive Feld liegt im sichtbaren Teil.
      const active = boxes.find((box) => box.active)
      expect(active).toBeDefined()
      expect(active.x).toBeGreaterThanOrEqual(area.x - 2)
      expect(active.x + active.width).toBeLessThanOrEqual(area.x + area.width + 2)
      expect(active.y).toBeGreaterThanOrEqual(area.y - 2)
      expect(active.y + active.height).toBeLessThanOrEqual(area.y + area.height + 2)
      // Ein Klick ins erste Feld macht es aktiv; es rollt ins Bild.
      await inPage(() => document.querySelector('.arrangement').scrollTo(0, 0))
      await find('section.field:nth-of-type(1) .file-preview h1').click()
      await expect(find('section.field:nth-of-type(1)')).toHaveClass(/\bactive\b/)
    })

    test('am äußeren Rand: Spalte über die ganze Höhe, Zeile über die ganze Breite', async () => {
      await openProject()
      await fileRow('README.md').click()
      await goTo('splitDown')
      await expect(fields()).toHaveCount(2)

      // Rechts außen: Vorschau und Spalte über die ganze Höhe, die Hälfte der Breite.
      await dragToOuterEdge(fileRow(second), 'right')
      await expect(find('.edge-target[data-target="outer-right"]')).toBeVisible()
      await expect(fields()).toHaveCount(2)
      await releaseInput()
      await expect(fields()).toHaveCount(3)
      let now = await layoutBoxes()
      const column = now.fields.find((box) => box.active)
      expect(near(column.height, now.area.height)).toBe(true)
      expect(near(column.x + column.width, now.area.x + now.area.width)).toBe(true)
      expect(near(column.width * 2, now.area.width)).toBe(true)

      // Unten außen: eine Zeile über die ganze Breite.
      await dragToOuterEdge(fileRow(third), 'bottom')
      await expect(find('.edge-target[data-target="outer-bottom"]')).toBeVisible()
      await releaseInput()
      await expect(fields()).toHaveCount(4)
      now = await layoutBoxes()
      const row = now.fields.find((box) => box.active)
      expect(near(row.width, now.area.width)).toBe(true)
      expect(near(row.y + row.height, now.area.y + now.area.height)).toBe(true)
      await expect(find('section.field.active .file-preview h1')).toContainText(third, innerText)
    })
  })

  test.describe('Feld vorübergehend vergrößern (app-rahmen/42)', () => {
    const second = 'vergroessern-zwei.md'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const fields = () => findAll('section.field')
    const maximizeButton = (scope) => find('button.maximize-pane', scope)

    /** Der Hauptbereich und die Felder in ihrer Reihenfolge: Platz, ob sichtbar, ob aktiv. */
    const arrangement = () =>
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
          fields: [...document.querySelectorAll('section.field')].map((field) => ({
            ...box(field),
            hidden: getComputedStyle(field).visibility === 'hidden',
            active: field.classList.contains('active')
          })),
          dividers: document.querySelectorAll('[role="separator"][aria-label="Teiler zwischen den Feldern"]').length
        }
      })
    const near = (a, b) => Math.abs(a - b) <= 2
    const sameBox = (a, b) => near(a.x, b.x) && near(a.y, b.y) && near(a.width, b.width) && near(a.height, b.height)

    /** Zwei Felder: README.md links, die zweite Datei rechts (aktiv). */
    async function openTwoFields() {
      await openProject()
      await fileRow('README.md').click()
      await menuOf(fileRow(second))
      await chooseInEntryMenu('Rechts daneben öffnen')
      await expect(fields()).toHaveCount(2)
    }

    test.beforeAll(async () => {
      await writeFile(join(project, second), 'zwei')
    })

    test.afterAll(async () => {
      await rm(join(project, second), { force: true })
    })

    test('mit einem Feld gibt es keinen Knopf, und das Kürzel tut nichts', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(fields()).toHaveCount(1)
      await expect(find('button.maximize-pane')).not.toBeAttached()
      await goTo('maximize')
      const {
        fields: [only]
      } = await arrangement()
      expect(only.hidden).toBe(false)
      await expect(find('button.maximize-pane')).not.toBeAttached()
    })

    test('Kürzel und Knopf vergrößern das aktive Feld und stellen die Anordnung samt Teilerlage wieder her', async () => {
      await openTwoFields()
      const before = await arrangement()
      expect(before.dividers).toBe(1)
      const active = find('section.field.active')
      await expect(maximizeButton(active)).toHaveAttribute('aria-label', 'Vergrößern')

      // Kürzel: das aktive Feld füllt den Hauptbereich, das andere bleibt, wie es ist, nur unsichtbar.
      await goTo('maximize')
      const zoomed = await arrangement()
      expect(sameBox(zoomed.fields[1], zoomed.area)).toBe(true)
      expect(zoomed.fields[1].hidden).toBe(false)
      expect(zoomed.fields[0].hidden).toBe(true)
      expect(sameBox(zoomed.fields[0], before.fields[0])).toBe(true)
      expect(zoomed.dividers).toBe(0)
      await expect(maximizeButton(active)).toHaveAttribute('aria-label', 'Anordnung wiederherstellen')
      await expect(find('section.field.active .file-preview h1')).toContainText(second, innerText)

      // Derselbe Weg zurück: die Felder liegen wieder an ihrer Stelle.
      await goTo('maximize')
      expect(await arrangement()).toEqual(before)
      await expect(maximizeButton(active)).toHaveAttribute('aria-label', 'Vergrößern')

      // Der Knopf tut dasselbe.
      await maximizeButton(active).click()
      expect(sameBox((await arrangement()).fields[1], before.area)).toBe(true)
      await maximizeButton(active).click()
      expect(await arrangement()).toEqual(before)
    })

    test('Esc in einer Datei stellt die Anordnung wieder her, ohne ein Feld zu schließen', async () => {
      await openTwoFields()
      const before = await arrangement()
      await goTo('maximize')
      await expect(find('section.field.active button.maximize-pane')).toHaveAttribute(
        'aria-label',
        'Anordnung wiederherstellen'
      )
      await keys(Key.Escape)
      await expect(find('section.field.active button.maximize-pane')).toHaveAttribute('aria-label', 'Vergrößern')
      await expect(fields()).toHaveCount(2)
      expect(await arrangement()).toEqual(before)
    })

    test('das Terminal im vergrößerten Feld passt seine Größe an und bleibt angehängt', async () => {
      // Eine Session läuft im Hintergrund, damit ihre Kachel ein Terminal hat.
      const agentsFile = join(e2eRoot, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
      const others = JSON.parse(agents).filter(({ sessionId }) => sessionId !== idOf(3))
      await writeFile(
        agentsFile,
        JSON.stringify([
          ...others,
          { sessionId: idOf(3), id: 'vergr03', kind: 'background', status: 'idle', cwd: project, startedAt: Date.now() }
        ])
      )
      try {
        await maximizeTerminal()
      } finally {
        await writeFile(agentsFile, agents)
      }
    })

    async function maximizeTerminal() {
      await openProject()
      await find('article.has-live').click()
      const terminal = find('.pane:not(.preview) .host')
      await expect(terminal).toBeVisible()
      const cols = () => inPage(() => document.querySelector('.pane:not(.preview) .host')?.minimapTerminal?.cols)
      await goTo('splitRight')
      await expect(fields()).toHaveCount(2)
      // Ein Klick ins Terminal macht sein Feld wieder aktiv.
      await terminal.click()
      await expect(find('section.field.active .pane:not(.preview) .host')).toBeVisible()
      const before = await waitUntil(cols)
      const boxBefore = await arrangement()
      await goTo('maximize')
      await waitUntil(async () => (await cols()) > before, { timeoutMsg: 'Das Terminal ist nicht breiter geworden.' })
      await expect(terminal).toBeVisible()
      await goTo('maximize')
      await waitUntil(async () => (await cols()) === before, {
        timeoutMsg: 'Das Terminal hat nach dem Wiederherstellen nicht seine alte Größe.'
      })
      expect(await arrangement()).toEqual(boxBefore)
    }

    test('Teilen hebt das Vergrößern auf', async () => {
      await openTwoFields()
      await goTo('maximize')
      await goTo('splitDown')
      await expect(fields()).toHaveCount(3)
      await expect(find('h1=Leeres Feld')).toBeVisible()
      const { fields: boxes } = await arrangement()
      expect(boxes.some(({ hidden }) => hidden)).toBe(false)
      const labels = await inPage(() =>
        [...document.querySelectorAll('button.maximize-pane')].map((button) => button.getAttribute('aria-label'))
      )
      expect(labels).toEqual(['Vergrößern', 'Vergrößern', 'Vergrößern'])
    })
  })
})
