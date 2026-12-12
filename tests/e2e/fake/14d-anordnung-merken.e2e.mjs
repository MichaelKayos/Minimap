import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { canvasPlan, projectName, sessionTitles } from '../fixtures/fixtures.mjs'
import {
  Key,
  expect,
  find,
  findAll,
  fromCenter,
  inPage,
  innerText,
  keys,
  restartApp,
  test,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project, backToGrid, goTo, sidebarTab, menuOf, chooseInEntryMenu, restoreMenus } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { expectNoResizeError, openInWorkspace, watchResizeError } from './support/workspace-fields.mjs'

nordlicht(({ openProject }) => {
  test.describe('Anordnung je Umgebung merken (app-rahmen/43)', () => {
    const note = 'anordnung-notiz.txt'
    const layoutsFile = join(e2eRoot, 'profile', 'layouts.json')
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const tileOf = (title) => find(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const fields = () => findAll('section.field')
    const openLayout = () => find('button.open-layout')
    const askDialog = () => find('dialog.ask-dialog')
    const editor = () => find(`section.field .file-preview [aria-label="Text der Datei"]`)

    /** Die Felder in ihrer Reihenfolge: Platz, ob aktiv, ob sichtbar. */
    const fieldBoxes = () =>
      inPage(() =>
        [...document.querySelectorAll('section.field')].map((field) => {
          const rect = field.getBoundingClientRect()
          return {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            active: field.classList.contains('active'),
            title: field.querySelector('h1')?.textContent?.trim(),
            visible: field.checkVisibility({ visibilityProperty: true })
          }
        })
      )
    /** Was in `layouts.json` für die Umgebung steht. */
    const remembered = async () => {
      const stored = JSON.parse(await readFile(layoutsFile, 'utf8').catch(() => '{}'))
      return Object.entries(stored).find(([key]) => key !== 'version')?.[1]
    }
    const panesOf = (node) => (node.kind === 'pane' ? [node.content] : node.children.flatMap(panesOf))

    test.beforeAll(async () => {
      await writeFile(join(project, note), 'notiz')
    })

    test.afterAll(async () => {
      await rm(join(project, note), { force: true })
    })

    test('Zurück zum Raster fragt nicht; „Workspace öffnen“ bringt Felder, Teilerlage, aktives Feld und Ungespeichertes unverändert zurück', async () => {
      await openProject()
      await fileRow('README.md').click()
      try {
        await menuOf(fileRow(note))
        await chooseInEntryMenu('Rechts daneben öffnen')
      } finally {
        await restoreMenus()
      }
      await expect(fields()).toHaveCount(2)
      await expect(editor()).toHaveValue('notiz')
      await inPage(() => {
        const field = document.querySelector('section.field.active textarea')
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      })
      await keys(' neu')
      await expect(find('section.field.active .file-label .dirty')).toBeVisible()
      // Der Teiler zwei Schritte nach rechts, dann wird das linke Feld aktiv.
      await find('[role="separator"][aria-label="Teiler zwischen den Feldern"]').focus()
      await keys(Key.ArrowRight, Key.ArrowRight)
      await fields().nth(0).click()
      await expect(fields().nth(0)).toHaveClass(/\bactive\b/)
      const before = await fieldBoxes()
      expect(before[0].width).toBeGreaterThan(before[1].width)
      // Die Datei bleibt dieselbe Ansicht: eine Marke an ihrem Element überlebt nur, wenn nichts neu lädt.
      await inPage(() => (document.querySelectorAll('section.field .file-preview')[1].dataset.e2e = 'gleich'))

      // Cmd/Ctrl+Shift+G: ohne Rückfrage ins Raster, die Anordnung bleibt unsichtbar stehen.
      await backToGrid()
      await expect(find(`h2=${sessionTitles.active}`)).toBeVisible()
      await expect(askDialog()).not.toBeAttached()
      expect((await fieldBoxes()).every(({ visible }) => !visible)).toBe(true)
      // Der Knopf vor „Beendet“ mit der Miniatur: zwei Felder, das linke gefüllt.
      await expect(openLayout()).toHaveText('Workspace', innerText)
      const buttons = await inPage(() =>
        [...document.querySelectorAll('.list-buttons button')].map((button) => button.textContent.trim())
      )
      expect(buttons[0]).toContain('Workspace')
      expect(buttons[2]).toContain('Beendet')
      await expect(findAll('svg.mini-layout rect', openLayout())).toHaveCount(2)
      const on = await inPage(() =>
        [...document.querySelectorAll('button.open-layout rect')].map((rect) => rect.classList.contains('on'))
      )
      expect(on).toEqual([true, false])
      // Gemerkt wird ohne ungespeicherte Änderungen, mit Pfaden relativ zur Umgebung.
      await waitUntil(async () => (await remembered())?.active === 0, {
        timeoutMsg: 'layouts.json nennt das linke Feld nicht als aktiv.'
      })
      expect(panesOf((await remembered()).root)).toEqual([
        { kind: 'file', path: 'README.md' },
        { kind: 'file', path: note }
      ])

      await openLayout().click()
      await expect(fields().nth(0)).toBeVisible()
      expect(await fieldBoxes()).toEqual(before)
      await expect(askDialog()).not.toBeAttached()
      await expect(editor()).toHaveValue('notiz neu')
      await expect(find('section.field:nth-of-type(2) .file-preview')).toHaveAttribute('data-e2e', 'gleich')

      // „Alle Sessions“ über dem Session-Baum geht denselben Weg.
      await sidebarTab('sessions').click()
      try {
        await find('button*=Alle Sessions').click()
        await expect(openLayout()).toBeVisible()
        await expect(askDialog()).not.toBeAttached()
      } finally {
        await sidebarTab('explorer').click()
      }
      await openLayout().click()
      await expect(editor()).toHaveValue('notiz neu')

      // Hinter dem Raster fragt die Datei weiter, sobald sie ihr Feld verlässt; „Abbrechen“ lässt alles offen.
      const cancel = async () => {
        await expect(askDialog()).toContainText('ungespeicherte Änderungen', innerText)
        await find('button=Abbrechen', askDialog()).click()
        await expect(askDialog()).not.toBeAttached()
      }
      await fields().nth(1).click()
      await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
      await backToGrid()
      await expect(openLayout()).toBeVisible()
      // Fenster schließen und Beenden der App.
      await host.window.close(projectName)
      await cancel()
      await host.quit()
      await cancel()
      await expect(openLayout()).toBeVisible()
      // Die Session öffnet sich allein; der Workspace mit der bearbeiteten Datei bleibt erhalten.
      await tileOf(sessionTitles.review).click()
      await expect(find('.item-detail .reading')).toBeVisible()
      await backToGrid()
      await openLayout().click()
      await expect(fields()).toHaveCount(2)
      await expect(askDialog()).not.toBeAttached()
      await expect(editor()).toHaveValue('notiz neu')
      await expect(find('section.field:nth-of-type(2) .file-preview')).toHaveAttribute('data-e2e', 'gleich')
      // ✕ am Feld der Datei: Sie verlässt ihr Feld, das fragt.
      await find('section.field:nth-of-type(2) button[aria-label="Feld schließen"]').click()
      await cancel()
      await expect(fields()).toHaveCount(2)
      await expect(editor()).toHaveValue('notiz neu')

      // Speichern, damit nichts offen bleibt.
      await fields().nth(1).click()
      await host.menu.click(['Datei', 'Speichern'], { window: projectName })
      await expect(find('section.field .file-label .dirty')).not.toBeAttached()
      expect(await readFile(join(project, note), 'utf8')).toBe('notiz neu')
      await writeFile(join(project, note), 'notiz')
    })

    test('eine geänderte Canvas fragt beim Zurück zum Raster nicht und steht unverändert wieder da', async () => {
      const canvasFile = join(project, 'plan.canvas')
      try {
        await openProject()
        await watchResizeError()
        await openInWorkspace('plan.canvas')
        await expect(find('.canvas-view .vue-flow__node').first()).toBeVisible()
        // Eine freie Stelle der Fläche für einen neuen Textknoten.
        const free = await inPage(() => {
          const pane = document.querySelector('.vue-flow__pane').getBoundingClientRect()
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
            if (isPane(pane.x + pane.width / 2 + dx, pane.y + pane.height / 2 + dy)) return { x: dx, y: dy }
          }
          return null
        })
        expect(free).not.toBeNull()
        await find('.vue-flow__pane').dblclick({ position: await fromCenter(find('.vue-flow__pane'), free) })
        await expect(find('.canvas-view textarea')).toBeFocused()
        await keys('Entwurf')
        await inPage(() => (document.querySelector('.canvas-view').dataset.e2e = 'gleich'))

        await backToGrid()
        await expect(openLayout()).toBeVisible()
        await expect(askDialog()).not.toBeAttached()
        await openLayout().click()
        await expect(find('.canvas-view')).toBeVisible()
        await expect(askDialog()).not.toBeAttached()
        // Dieselbe Ansicht mit dem neuen Knoten: nichts neu geladen.
        await expect(find('.canvas-view')).toHaveAttribute('data-e2e', 'gleich')
        await expect(find('.canvas-view')).toContainText('Entwurf', innerText)
        await expectNoResizeError()
        await keys(Key.Escape)
      } finally {
        await writeFile(canvasFile, canvasPlan)
      }
    })

    test('eine Kachel öffnet die Detailansicht; der Workspace bleibt bis nach dem Neustart erhalten', async () => {
      await openProject()
      await expect(find(`h2=${sessionTitles.active}`)).toBeVisible()
      await expect(openLayout()).toBeVisible()
      await expect(find('svg.mini-layout', openLayout())).not.toBeAttached()
      await expect(find('.in-layout:not([hidden])')).not.toBeAttached()

      // Erste Session als Leseansicht, daneben ein leeres Feld (aktiv).
      await tileOf(sessionTitles.review).click()
      await expect(find('.reading')).toBeVisible()
      await goTo('splitRight')
      await expect(fields()).toHaveCount(2)
      await backToGrid()
      await expect(openLayout()).toHaveText('Workspace', innerText)
      await expect(find('.in-layout', tileOf(sessionTitles.review))).toHaveText('in der Anordnung', innerText)
      await expect(find('.in-layout', tileOf(sessionTitles.active))).not.toBeVisible()

      // Diese Session steht in keinem Feld. Die Detailansicht lässt das zweite Feld leer.
      await tileOf(sessionTitles.active).click()
      await expect(find('.item-detail .reading')).toBeVisible()
      await expect(find('.arrangement')).not.toBeVisible()
      await backToGrid()
      // Diese Session hat ein Feld, das sie auch in der Detailansicht behält.
      await tileOf(sessionTitles.review).click()
      await expect(find('.item-detail .reading')).toBeVisible()
      await expect(fields()).toHaveCount(2)
      await backToGrid()
      // Leere Felder stehen nur im aktuellen Workspace. Für den Neustart füllen wir das zweite Feld.
      await openLayout().click()
      await expect(find('h1=Leeres Feld')).toBeVisible()
      await openInWorkspace(note)
      await backToGrid()
      await waitUntil(
        async () => {
          const stored = await remembered()
          return stored?.active === 1 && panesOf(stored.root).length === 2
        },
        { timeoutMsg: 'layouts.json hat die Anordnung nicht.' }
      )

      // Nach dem Neustart: zuerst das Raster, Knopf und Kacheln wie vorher.
      await restartApp()
      await openProject()
      await expect(find(`h2=${sessionTitles.active}`)).toBeVisible()
      expect((await fieldBoxes()).every(({ visible }) => !visible)).toBe(true)
      await expect(openLayout()).toHaveText('Workspace', innerText)
      await expect(find('.in-layout', tileOf(sessionTitles.review))).toBeVisible()
      await expect(find('.in-layout', tileOf(sessionTitles.active))).not.toBeVisible()
      await openLayout().click()
      await expect(fields()).toHaveCount(2)
      await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
      await expect(find(`h1=${note}`)).toBeVisible()
      // „Workspace öffnen“ fehlt, solange sie zu sehen ist; hinter dem Raster ist sie wieder da.
      await backToGrid()
      await expect(openLayout()).toBeVisible()
    })

    test('die Dateisuche öffnet ein neues Feld rechts neben dem aktiven; ist es zu schmal, darunter (terminal/35)', async () => {
      await openProject()
      await watchResizeError()
      const size = await inPage(() => ({ width: window.innerWidth, height: window.innerHeight }))
      // Breit genug, dass das linke von zwei Feldern Platz für zwei Felder von 240 px hat.
      await host.window.resizeContent(projectName, 1600, 900)
      try {
        await tileOf(sessionTitles.review).click()
        await expect(find('.reading')).toBeVisible()
        try {
          await menuOf(fileRow('README.md'))
          await chooseInEntryMenu('Rechts daneben öffnen')
        } finally {
          await restoreMenus()
        }
        await expect(fields()).toHaveCount(2)
        // Aktiv ist das linke Feld mit der Leseansicht.
        await fields().nth(0).click()
        await expect(fields().nth(0)).toHaveClass(/\bactive\b/)
        const [left] = await fieldBoxes()
        expect(left.width).toBeGreaterThanOrEqual(480)
        await backToGrid()

        // Die Dateisuche öffnet ein drittes Feld rechts neben dem aktiven.
        await openInWorkspace('Konzept.md')
        await expect(fields()).toHaveCount(3)
        await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
        await expect(find('section.field:nth-of-type(1) .reading')).toBeVisible()
        await expect(find('section.field:nth-of-type(2) .file-preview')).toBeVisible()
        await expect(find('section.field:nth-of-type(3) .file-preview')).toBeVisible()
        const [kept, added] = await fieldBoxes()
        expect(added.y).toBe(kept.y)
        expect(Math.abs(added.x - (kept.x + kept.width))).toBeLessThanOrEqual(2)
        expect(added.width).toBeLessThan(480)

        // Das neue Feld ist zu schmal für zwei: Eine Datei kommt darunter.
        await openInWorkspace(note)
        await expect(fields()).toHaveCount(4)
        await expect(find(`h1=${note}`)).toBeVisible()
        const boxes = await fieldBoxes()
        const source = boxes.find(({ title }) => title === 'Konzept.md')
        const opened = boxes.find(({ title }) => title === note)
        if (!source || !opened) throw new Error('Das Ausgangsfeld oder das neue Feld fehlt.')
        expect(opened.x).toBe(source.x)
        expect(Math.abs(opened.y - (source.y + source.height))).toBeLessThanOrEqual(2)
        await backToGrid()
      } finally {
        await host.window.resizeContent(projectName, size.width, size.height)
      }
      await expectNoResizeError()
    })
  })
})
