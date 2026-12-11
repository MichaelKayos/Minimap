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
  pause,
  pointer,
  releaseInput,
  restartApp,
  test,
  textOf,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  backToGrid,
  goTo,
  sidebarTab,
  treeRow,
  menuOf,
  chooseInEntryMenu,
  enabledInsert,
  restoreMenus,
  expectLive
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  /** Die Dateisuche öffnet ihre Treffer in der Anordnung. */
  async function openInWorkspace(name) {
    await host.menu.click(['Datei', 'Datei suchen …'], { window: projectName })
    const search = find('dialog.file-search')
    await expect(find('input', search)).toBeFocused()
    await keys(name)
    await waitUntil(async () => (await textOf(search)).includes(name))
    await keys(Key.Enter)
    await expect(search).not.toBeVisible()
  }

  async function watchResizeError() {
    await inPage(() => {
      window.addEventListener('error', ({ message }) => {
        if (message === 'ResizeObserver loop completed with undelivered notifications.')
          document.body.dataset.resizeObserverError = message
      })
    })
  }

  async function expectNoResizeError() {
    const error = await inPage(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return document.body.dataset.resizeObserverError
    })
    expect(error).toBeUndefined()
  }

  test.describe('Datei neben das Vollbild ziehen', () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const received = (attachId) => readFile(join(e2eRoot, `eingabe-${attachId}`), 'utf8')
    const second = 'zweite-notiz.md'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const terminalHost = () => find('.pane:not(.preview) .host')
    const tile = () => find('article.has-live')
    const closeButtons = () => findAll('button[aria-label="Feld schließen"]')
    /** Die Randzone des ersten Feldes; beim Ziehen hat jedes Feld vier (app-rahmen/38). */
    const zone = (side) => find(`[data-zone="${side}"]`)
    /** Die Vorschau über dem Feld: Hier entstünde das neue. */
    const zoneTarget = (side) => find(`.zone-target[data-target="${side}"]`)
    const previews = () => findAll('.file-preview')
    let agents

    async function runInBackground(attachId) {
      const agent = {
        sessionId: '00000000-0000-4000-8000-000000000003',
        id: attachId,
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
    }

    const attachStarted = (attachId) =>
      waitUntil(() =>
        received(attachId).then(
          () => true,
          () => false
        )
      )

    /** Breite und Lage des Hauptbereichs, damit „halbiert“ messbar ist. */
    const rects = () =>
      inPage(() => {
        const box = (element) => {
          const rect = element?.getBoundingClientRect()
          return rect && { x: Math.round(rect.x), width: Math.round(rect.width) }
        }
        return {
          content: box(document.querySelector('.content')),
          session: box(document.querySelector('.fullscreen:not(.hidden)')),
          previews: [...document.querySelectorAll('.file-preview')].map(box),
          terminal: box(document.querySelector('.pane:not(.preview) .host'))
        }
      })

    /** Die Hälfte liegt links oder rechts und ist halb so breit wie der Hauptbereich. */
    const isHalf = (box, content, side) =>
      Math.abs(box.width * 2 - content.width) <= 2 &&
      Math.abs(box.x - (side === 'left' ? content.x : content.x + content.width / 2)) <= 2

    /**
     * Beginnt, `row` zu ziehen, und bleibt über der Randzone des Feldes stehen, innerhalb
     * des äußeren Streifens von 28 px. Loslassen kommt später.
     */
    async function dragToEdge(row, side) {
      const { content } = await rects()
      const x = side === 'left' ? content.x + 80 : content.x + content.width - 80
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(x, 300)
      await pause(100)
    }

    const release = () => releaseInput()

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      await writeFile(join(project, second), 'zweite')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
      await rm(join(project, second), { force: true })
    })

    test('fügt über das Menü in die aktive Session ein, auch wenn ein Feld mit Datei aktiv ist (app-rahmen/39)', async () => {
      await runInBackground('geteilt8')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      await attachStarted('geteilt8')
      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(previews()).toHaveCount(1)
      try {
        // Aktiv ist die Datei im zweiten Feld: Der Eintrag nennt die zuletzt aktive Session und fügt dort ein.
        let label
        await waitUntil(async () => (label = enabledInsert(await menuOf(fileRow(second)))) !== undefined)
        expect(label).toMatch(/^In „.+“ einfügen$/)
        await chooseInEntryMenu(label)
        await waitUntil(async () => (await received('geteilt8')).includes(second))
        const first = `\x1b[200~@${second} \x1b[201~`
        expect(await received('geteilt8')).toBe(first)

        // Die Datei im Feld lässt sich weiter aufs Terminal ziehen, nur nicht an eine Randzone.
        await expect(fileRow('README.md')).toHaveAttribute('draggable', 'true')
        await fileRow('README.md').dragTo(terminalHost())
        await waitUntil(async () => (await received('geteilt8')).includes('README'))
        expect(await received('geteilt8')).toBe(`${first}\x1b[200~@README.md \x1b[201~`)
        await expect(previews()).toHaveCount(1)
      } finally {
        await restoreMenus()
      }
    })

    test('zeigt beim Ziehen an den Rand eine Vorschau und lässt das Vollbild bei Abbruch, wie es war', async () => {
      await runInBackground('geteilt3')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      await attachStarted('geteilt3')
      // Ohne Ziehen gibt es keine Randzonen.
      await expect(zone('right')).not.toBeAttached()
      const before = await rects()
      expect(before.session.width).toBe(before.content.width)

      await dragToEdge(fileRow('README.md'), 'right')
      // Beim Ziehen: vier Zonen am Feld, die Vorschau rechts liegt darüber; die Session bleibt ganz.
      await expect(zone('right')).toBeVisible()
      await expect(zone('top')).toBeAttached()
      await expect(zone('bottom')).toBeAttached()
      await expect(zoneTarget('right')).toBeVisible()
      expect(await textOf(zoneTarget('right'))).toContain('Rechts öffnen')
      const now = await rects()
      expect(now.session.width).toBe(before.content.width)
      expect(await previews().count()).toBe(0)

      // Zone verlassen (Mitte des Terminals): keine Vorschau mehr.
      await pointer.move(before.content.x + before.content.width / 2, 300)
      await expect(find('.zone-target')).not.toBeAttached()
      // Auf die linke Seite: die Vorschau links.
      await pointer.move(before.content.x + 80, 300)
      await expect(zoneTarget('left')).toBeVisible()
      // Abbruch: außerhalb loslassen, im Baum, der nichts annimmt.
      await pointer.moveTo(find('.explorer'))
      await release()
      await expect(zone('left')).not.toBeAttached()
      await expect(find('.zone-target')).not.toBeAttached()
      expect((await rects()).session.width).toBe(before.content.width)
      expect(await previews().count()).toBe(0)
      // Auch die Eingabe des Terminals ist unberührt.
      expect(await received('geteilt3')).toBe('')
    })

    test('öffnet die Datei beim Loslassen, hält genau eine Hälfte aktiv und schreibt nur dorthin', async () => {
      await runInBackground('geteilt4')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      await attachStarted('geteilt4')

      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(find('.file-preview')).toBeVisible()
      const split = await rects()
      expect(isHalf(split.session, split.content, 'left')).toBe(true)
      expect(isHalf(split.previews[0], split.content, 'right')).toBe(true)
      // Das Terminal hat seine Größe an die Hälfte angepasst.
      expect(split.terminal.width).toBeLessThan(split.content.width / 2)
      // Jede Hälfte hat ein ✕. Die Datei ist aktiv, nicht die Session.
      expect(await closeButtons().count()).toBe(2)
      await expect(find('.file-preview.current')).toBeAttached()
      await expect(find('.fullscreen.current')).not.toBeAttached()
      // Der Pfad wurde nicht ins Terminal eingefügt.
      expect(await received('geteilt4')).toBe('')

      // Auch geteilt hat jedes Feld seine vier Randzonen (app-rahmen/38). Losgelassen wird
      // im Baum, der nichts annimmt: Es bleibt bei zwei Feldern.
      await dragToEdge(fileRow(second), 'left')
      await expect(findAll('[data-zone="left"]')).toHaveCount(2)
      await pointer.moveTo(find('.explorer'))
      await release()
      expect(await previews().count()).toBe(1)
      await expect(find('[data-zone]')).not.toBeAttached()

      // Tastatur nur an die aktive Hälfte: erst die Datei, dann die Session.
      await keys('abc')
      await pause(300)
      expect(await received('geteilt4')).toBe('')
      await terminalHost().click()
      await expect(find('.fullscreen.current')).toBeAttached()
      await keys('x')
      await waitUntil(async () => (await received('geteilt4')).includes('x'))
      expect(await received('geteilt4')).not.toContain('abc')

      // Die Dateisuche öffnet die Datei in einem neuen Feld neben der aktiven Session (terminal/35).
      await openInWorkspace(second)
      await waitUntil(async () => (await previews().count()) === 2)
      await expect(find('.fullscreen:not(.hidden)')).toBeAttached()
      expect(await closeButtons().count()).toBe(3)
      expect(await received('geteilt4')).not.toContain(second)
    })

    test('behält mit ◀ Raster die Teilung hinter dem Raster und lässt die Session angehängt (app-rahmen/43)', async () => {
      await runInBackground('geteilt6')
      await openProject()
      await tile().click()
      await attachStarted('geteilt6')
      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(find('.file-preview')).toBeVisible()

      await backToGrid()
      await expect(tile()).toBeVisible()
      // Die Anordnung bleibt unsichtbar stehen (app-rahmen/43).
      await expect(find('.file-preview')).not.toBeVisible()
      // „Workspace öffnen“ bringt sie zurück: die Session in ihrem Feld, die Datei daneben. Die Kachel
      // zeigte die Session allein in der Detailansicht.
      await find('button.open-layout').click()
      await expect(terminalHost()).toBeVisible()
      await expect(find('.file-preview')).toBeVisible()
      const now = await rects()
      expect(isHalf(now.session, now.content, 'left')).toBe(true)
      expect(await previews().count()).toBe(1)
    })

    test('verschiebt den Teiler bis zur Mindestbreite von 240 px und beginnt jede Teilung bei 50/50', async () => {
      const divider = () => find('[role="separator"]:not([aria-controls="environment-explorer"])')
      /** Zieht den Teiler zu `share` der Breite des Hauptbereichs und lässt los. */
      async function dragDivider(share) {
        const { content } = await rects()
        await pointer.moveTo(divider())
        await pointer.down()
        await pointer.moveBy(-10, 0)
        await pointer.move(Math.round(content.x + content.width * share), 300)
        await pointer.up()
      }
      /** Die Breite im Verhältnis zum Hauptbereich, auf ein Prozent genau. */
      const share = (box, content) => Math.round((box.width / content.width) * 100)

      await runInBackground('geteilt7')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      await attachStarted('geteilt7')
      // Ohne Teilung gibt es keinen Teiler.
      await expect(divider()).not.toBeAttached()
      await dragToEdge(fileRow('README.md'), 'right')
      // Auch nicht, solange das neue Feld erst eine Vorschau ist.
      await expect(divider()).not.toBeAttached()
      await release()
      await expect(find('.file-preview')).toBeVisible()
      await expect(divider()).toBeVisible()
      // Teiler auf 35 %: Die Session links schmaler, die Datei rechts breiter. 35 % bleiben auch im
      // kleinen Fenster der Canvas-Fälle (1008 px) über der Mindestbreite von 240 px.
      await dragDivider(0.35)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 35
      })
      let now = await rects()
      expect(share(now.previews[0], now.content)).toBe(65)
      expect(Math.abs(now.previews[0].x - (now.content.x + now.content.width * 0.35))).toBeLessThanOrEqual(2)
      // Das Terminal passt seine Größe an. Rahmen und Innenabstand nehmen 42px.
      await waitUntil(async () => {
        const { terminal, session } = await rects()
        return terminal.width < session.width && terminal.width > session.width - 50
      })
      // Der Teiler macht keine Hälfte aktiv, und nichts kam in der Session an.
      await expect(find('.file-preview.current')).toBeAttached()
      await expect(find('.fullscreen.current')).not.toBeAttached()
      expect(await received('geteilt7')).toBe('')
      // Hat die Session die Tastatur, behält sie sie nach dem Ziehen am Teiler.
      await terminalHost().click()
      await expect(find('.fullscreen.current')).toBeAttached()
      await dragDivider(0.4)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 40
      })
      // Eine Taste, die auf QWERTY und QWERTZ gleich liegt.
      await keys('w')
      await waitUntil(async () => (await received('geteilt7')).includes('w'), {
        timeoutMsg: 'Nach dem Ziehen am Teiler kam die Eingabe nicht in der Session an.'
      })

      // Über die Grenze hinaus: Der Teiler bleibt an der Mindestbreite von 240 px stehen, auf beiden Seiten.
      await dragDivider(0.02)
      await waitUntil(async () => Math.abs((await rects()).session.width - 240) <= 1)
      await dragDivider(0.99)
      await waitUntil(async () => Math.abs((await rects()).previews[0].width - 240) <= 1)
      expect((await rects()).session.width).toBeGreaterThan(240)

      // Tastatursteuerung behält den Fokus am Teiler, auch neben einem Terminal; Home geht an die Grenze.
      await inPage(() =>
        document.querySelector('[role="separator"]:not([aria-controls="environment-explorer"])').focus()
      )
      await keys(Key.Home)
      const low = Number(await divider().getAttribute('aria-valuemin'))
      expect(Math.abs(low - (240 / now.content.width) * 100)).toBeLessThanOrEqual(1)
      await expect(divider()).toHaveAttribute('aria-valuenow', String(low))
      await keys(Key.ArrowRight)
      await expect(divider()).toHaveAttribute('aria-valuenow', String(low + 3))
      await expect(divider()).toBeFocused()

      // Eine neue Teilung beginnt wieder bei 50/50.
      await closeButtons().nth(1).click()
      await expect(divider()).not.toBeAttached()
      await dragToEdge(fileRow('README.md'), 'left')
      await release()
      await expect(find('.file-preview')).toBeVisible()
      now = await rects()
      expect(isHalf(now.session, now.content, 'right')).toBe(true)
      expect(isHalf(now.previews[0], now.content, 'left')).toBe(true)
    })

    test('teilt auch Datei + Datei', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(find('.file-preview')).toBeVisible()
      await dragToEdge(fileRow(second), 'right')
      await release()
      await waitUntil(async () => (await previews().count()) === 2)
      const now = await rects()
      expect(isHalf(now.previews[0], now.content, 'left')).toBe(true)
      expect(isHalf(now.previews[1], now.content, 'right')).toBe(true)
      expect(await closeButtons().count()).toBe(2)
    })
  })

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
        'Neue Session',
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

  test.describe('Felder per Tastatur und Ansage (app-rahmen/41)', () => {
    const second = 'tastatur-zwei.md'
    const note = 'tastatur-notiz.txt'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const fields = () => findAll('section.field')
    const activeIndex = () =>
      inPage(() =>
        [...document.querySelectorAll('section.field')].findIndex((field) => field.classList.contains('active'))
      )
    const expectActive = (index) =>
      waitUntil(async () => (await activeIndex()) === index, { timeoutMsg: `Feld ${index + 1} ist nicht aktiv.` })

    /** README.md links (1), die zweite Datei rechts oben (2), darunter ein leeres Feld (3, aktiv). */
    async function openThreeFields() {
      await openProject()
      await fileRow('README.md').click()
      await menuOf(fileRow(second))
      await chooseInEntryMenu('Rechts daneben öffnen')
      await expect(fields()).toHaveCount(2)
      await goTo('splitDown')
      await expect(fields()).toHaveCount(3)
      await expect(find('h1=Leeres Feld')).toBeVisible()
    }

    test.beforeAll(async () => {
      await writeFile(join(project, second), 'zwei')
      await writeFile(join(project, note), 'notiz')
    })

    test.afterAll(async () => {
      await rm(join(project, second), { force: true })
      await rm(join(project, note), { force: true })
    })

    test('Nachbarfeld in jede Richtung, ohne Nachbarn nichts, mit Ansage von Nummer, Zahl und Titel', async () => {
      await openThreeFields()
      await expectActive(2)
      await expectLive('Feld 3 von 3: Leeres Feld')
      await goTo('paneUp')
      await expectActive(1)
      await expectLive(`Feld 2 von 3: ${second}`)
      await goTo('paneLeft')
      await expectActive(0)
      await expectLive('Feld 1 von 3: README.md')
      // Links und oben von README.md liegt nichts: Es bleibt dort, und es gibt keine neue Ansage.
      await goTo('paneLeft')
      await goTo('paneUp')
      await pause(200)
      expect(await activeIndex()).toBe(0)
      await expectLive('Feld 1 von 3: README.md')
      await goTo('paneRight')
      await expectActive(1)
      await goTo('paneDown')
      await expectActive(2)
      await expectLive('Feld 3 von 3: Leeres Feld')
      // Die Kopfzeile der Datei nennt Name und Pfad; das aktive Feld trägt Rahmen und Klasse.
      await goTo('paneLeft')
      await expect(find('section.field.active .file-preview h1')).toContainText('README.md', innerText)
    })

    test('die Ansage einer Session nennt ihren Status als Wort', async () => {
      await openProject()
      // Die Session, die dich braucht, steht als Leseansicht links; rechts daneben ein leeres Feld.
      await find(`//article[.//h2[normalize-space(.)="${sessionTitles.review}"]]`).click()
      await expect(fields()).toHaveCount(1)
      await goTo('splitRight')
      await expect(fields()).toHaveCount(2)
      await goTo('paneLeft')
      await expectActive(0)
      await expectLive(`Feld 1 von 2: ${sessionTitles.review}, braucht dich`)
    })

    test('aus einem vergrößerten Feld stellt das Kürzel die Anordnung wieder her und wechselt', async () => {
      await openThreeFields()
      await goTo('paneUp')
      await expectActive(1)
      await goTo('maximize')
      await expect(find('section.field.active button.maximize-pane')).toHaveAttribute(
        'aria-label',
        'Anordnung wiederherstellen'
      )
      await goTo('paneLeft')
      await expectActive(0)
      const hidden = await inPage(() =>
        [...document.querySelectorAll('section.field')].map((field) => getComputedStyle(field).visibility === 'hidden')
      )
      expect(hidden).toEqual([false, false, false])
      await expect(find('button.maximize-pane[aria-label="Anordnung wiederherstellen"]')).not.toBeAttached()
    })

    test('das neu aktive Feld wird ins Bild gerollt, wenn der Hauptbereich rollt', async () => {
      await openThreeFields()
      // Weitere Felder rechts, bis die Mindestbreite den Hauptbereich zum Rollen bringt.
      for (let more = 0; more < 4; more += 1) await goTo('splitRight')
      await waitUntil(
        () =>
          inPage(() => {
            const area = document.querySelector('.arrangement')
            return area.scrollWidth > area.clientWidth
          }),
        { timeoutMsg: 'Der Hauptbereich rollt nicht.' }
      )
      const count = await inPage(() => document.querySelectorAll('section.field').length)
      // Ganz nach links: das erste Feld ist das einzige, das man sieht.
      for (let step = 0; step < count; step += 1) await goTo('paneLeft')
      const inView = (index) =>
        inPage((index) => {
          const area = document.querySelector('.arrangement').getBoundingClientRect()
          const field = document.querySelectorAll('section.field')[index].getBoundingClientRect()
          // Ein Feld, das breiter ist als der Ausschnitt, ist im Bild, wenn ein Stück davon zu sehen ist.
          const visible = Math.min(field.right, area.right) - Math.max(field.left, area.left)
          return visible >= Math.min(field.width, 200) - 1
        }, index)
      await waitUntil(() => inView(0), { timeoutMsg: 'Das erste Feld ist nicht im Bild.' })
      // Wieder nach rechts: Jedes Mal, wenn das Nachbarfeld aktiv wird, ist es zu sehen.
      for (let step = 0; step < count; step += 1) {
        await goTo('paneRight')
        const index = await activeIndex()
        await waitUntil(() => inView(index), { timeoutMsg: `Das aktive Feld ${index + 1} ist nicht im Bild.` })
      }
    })

    test('Schließen: das Kürzel schließt das aktive Feld wie ✕, mit einem Feld tut es nichts', async () => {
      await openThreeFields()
      await goTo('closePane')
      await expect(fields()).toHaveCount(2)
      await goTo('closePane')
      await expect(fields()).toHaveCount(1)
      await goTo('closePane')
      await pause(200)
      await expect(fields()).toHaveCount(1)
    })

    test('Schließen fragt bei ungespeicherten Änderungen der Datei', async () => {
      await openProject()
      await fileRow('README.md').click()
      await menuOf(fileRow(note))
      await chooseInEntryMenu('Rechts daneben öffnen')
      await expect(fields()).toHaveCount(2)
      await expect(find('section.field.active textarea')).toHaveValue('notiz')
      await inPage(() => {
        const field = document.querySelector('section.field.active textarea')
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      })
      await keys(' neu')
      await expect(find('section.field.active .file-label .dirty')).toBeVisible()
      await goTo('closePane')
      await expect(find('dialog.ask-dialog')).toBeVisible()
      await expect(fields()).toHaveCount(2)
      // Abbrechen lässt alles offen.
      await keys(Key.Escape)
      await expect(find('dialog.ask-dialog')).not.toBeAttached()
      await expect(fields()).toHaveCount(2)
    })

    test('sperrt ein Dateifeld im Menü und entsperrt es mit dem Schloss', async () => {
      await openProject()
      await fileRow('README.md').click()
      await goTo('splitRight')
      await expect(fields()).toHaveCount(2)
      const file = find('.file-preview')
      await host.contextMenu.capture()
      try {
        await find('button.more', file).click()
        await waitUntil(() => host.contextMenu.captured())
        await chooseInEntryMenu('Feld sperren')
      } finally {
        await restoreMenus()
      }
      const unlock = find('button.unlock-pane', file)
      await expect(unlock).toHaveAttribute('aria-label', 'Feld entsperren')
      await expect(find('button.close-pane', file)).not.toBeAttached()
      await goTo('closePane')
      await expect(fields()).toHaveCount(2)
      await unlock.click()
      await find('button.close-pane', file).click()
      await expect(fields()).toHaveCount(1)
    })

    test('Esc schließt nie ein Feld: Es führt ohne Rückfrage zurück ins Raster, die Anordnung bleibt', async () => {
      await openProject()
      await fileRow('README.md').click()
      await menuOf(fileRow(second))
      await chooseInEntryMenu('Rechts daneben öffnen')
      await expect(fields()).toHaveCount(2)
      await keys(Key.Escape)
      await expect(find('dialog.ask-dialog')).not.toBeAttached()
      await expect(find('h1=Sessions')).toBeVisible()
      await expect(find('button.open-layout')).toHaveText('Workspace', innerText)
      await find('button.open-layout').click()
      await expect(fields()).toHaveCount(2)
    })

    test('Esc in einem vergrößerten Feld stellt nur die Anordnung wieder her', async () => {
      await openProject()
      await fileRow('README.md').click()
      await menuOf(fileRow(second))
      await chooseInEntryMenu('Rechts daneben öffnen')
      await expect(fields()).toHaveCount(2)
      await goTo('maximize')
      // Erst vergrößert, dann Esc: Das Menü kommt über den Hauptprozess, die Taste direkt.
      await expect(find('section.field.active button.maximize-pane')).toHaveAttribute(
        'aria-label',
        'Anordnung wiederherstellen'
      )
      await keys(Key.Escape)
      await expect(find('button.maximize-pane[aria-label="Anordnung wiederherstellen"]')).not.toBeAttached()
      await expect(fields()).toHaveCount(2)
      await expect(find('h1=Sessions')).not.toBeVisible()
    })

    test('jeder Teiler ist ein Schieberegler mit Fokus und Tasten', async () => {
      await openThreeFields()
      const dividers = await inPage(() =>
        [...document.querySelectorAll('[role="separator"][aria-label="Teiler zwischen den Feldern"]')].map(
          (divider) => ({
            tabindex: divider.getAttribute('tabindex'),
            now: divider.getAttribute('aria-valuenow'),
            orientation: divider.getAttribute('aria-orientation')
          })
        )
      )
      // Drei Felder, zwei Teilungen: zwei Teiler, beide mit Tastatur erreichbar.
      expect(dividers).toHaveLength(2)
      expect(dividers.every(({ tabindex }) => tabindex === '0')).toBe(true)
      const horizontal = find(
        '[role="separator"][aria-label="Teiler zwischen den Feldern"][aria-orientation="horizontal"]'
      )
      await horizontal.focus()
      const before = Number(await horizontal.getAttribute('aria-valuenow'))
      await keys(Key.ArrowDown)
      await waitUntil(async () => Number(await horizontal.getAttribute('aria-valuenow')) === before + 3, {
        timeoutMsg: 'Pfeil runter bewegt den Teiler nicht um 3 %.'
      })
      await keys(Key.Home)
      await waitUntil(async () => Number(await horizontal.getAttribute('aria-valuenow')) < before, {
        timeoutMsg: 'Pos1 setzt den Teiler nicht an die Grenze.'
      })
    })
  })

  test.describe('Zurück und Vor mit Anordnungen (app-rahmen/44)', () => {
    const second = 'zurueck-zwei.md'
    const third = 'zurueck-drei.md'
    const note = 'zurueck-notiz.txt'
    const layoutsFile = join(e2eRoot, 'profile', 'layouts.json')
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const fields = () => findAll('section.field')
    const backButton = () => find('button.history-back')
    const forwardButton = () => find('button.history-forward')
    const askDialog = () => find('dialog.ask-dialog')
    const editor = () => find(`section.field .file-preview [aria-label="Text der Datei"]`)
    const restoreButton = () => find('button.maximize-pane[aria-label="Anordnung wiederherstellen"]')

    /** Die Felder in Lesereihenfolge: Datei (leer ohne), ob aktiv, Breite; dazu die Breite des Hauptbereichs. */
    const shown = () =>
      inPage(() => ({
        area: Math.round(document.querySelector('.arrangement').getBoundingClientRect().width),
        fields: [...document.querySelectorAll('section.field')].map((field) => ({
          name: field.querySelector('.file-label h1')?.getAttribute('title') ?? '',
          active: field.classList.contains('active'),
          width: Math.round(field.getBoundingClientRect().width)
        }))
      }))
    /** Wartet, bis die Felder diese Dateien zeigen und, bei mehreren, das Feld `active` aktiv ist. */
    async function expectFields(names, active) {
      let last
      await waitUntil(
        async () => {
          last = (await shown()).fields
          return (
            JSON.stringify(last.map(({ name }) => name)) === JSON.stringify(names) &&
            (active === undefined || last[active]?.active === true)
          )
        },
        { timeoutMsg: `Erwartet ${JSON.stringify(names)} mit Feld ${active} aktiv.` }
      ).catch((error) => {
        throw new Error(`${error.message} Zu sehen: ${JSON.stringify(last)}`)
      })
    }
    /** Was in `layouts.json` für die Umgebung steht. */
    const remembered = async () => {
      const stored = JSON.parse(await readFile(layoutsFile, 'utf8').catch(() => '{}'))
      return Object.entries(stored).find(([key]) => key !== 'version')?.[1]
    }
    const panesOf = (node) => (node.kind === 'pane' ? [node.content] : node.children.flatMap(panesOf))
    const near = (a, b) => Math.abs(a - b) <= 3

    async function openBeside(name, entry) {
      try {
        await menuOf(fileRow(name))
        await chooseInEntryMenu(entry)
      } finally {
        await restoreMenus()
      }
    }

    test.beforeAll(async () => {
      await writeFile(join(project, second), 'zwei')
      await writeFile(join(project, third), 'drei')
      await writeFile(join(project, note), 'notiz')
    })

    test.afterAll(async () => {
      await rm(join(project, second), { force: true })
      await rm(join(project, third), { force: true })
      await rm(join(project, note), { force: true })
    })

    test('Teilen, Öffnen und Schließen ergeben je einen Eintrag; Zurück stellt drei Schritte mit ihrem aktiven Feld wieder her, Aktivieren, Teiler und Vergrößern zählen nicht', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expectFields(['README.md'])
      await openBeside(second, 'Rechts daneben öffnen')
      await expectFields(['README.md', second], 1)
      await openBeside(third, 'Darunter öffnen')
      await expectFields(['README.md', second, third], 2)
      // Kein Eintrag: das linke Feld aktivieren, den Teiler ziehen, vergrößern und wiederherstellen.
      await fields().nth(0).click()
      await expectFields(['README.md', second, third], 0)
      await find('[role="separator"][aria-label="Teiler zwischen den Feldern"][aria-orientation="vertical"]').focus()
      await keys(Key.ArrowRight, Key.ArrowRight)
      await goTo('maximize')
      await expect(restoreButton()).toBeVisible()
      await goTo('maximize')
      await expect(restoreButton()).not.toBeAttached()
      // Die Dateisuche öffnet die Notiz in einem neuen Feld neben dem aktiven (terminal/35),
      // rechts oder darunter; in Lesereihenfolge folgt sie so oder so dem README.
      await openInWorkspace(note)
      await expectFields(['README.md', note, second, third], 1)
      // Schließen: ✕ am Feld der zweiten Datei.
      await find(`section.field:has(.file-label h1[title="${second}"]) button[aria-label="Feld schließen"]`).click()
      await expectFields(['README.md', note, third], 1)
      // Zurück hebt das Vergrößern auf.
      await goTo('maximize')
      await expect(restoreButton()).toBeVisible()

      await backButton().click()
      await expectFields(['README.md', note, second, third], 1)
      await expect(restoreButton()).not.toBeAttached()
      await expect(askDialog()).not.toBeAttached()
      // Die wiederhergestellte Teilung beginnt mit gleichen Anteilen: Die Spalte des README ist so breit
      // wie die der zweiten Datei, ob die Notiz rechts daneben oder darunter kam.
      const { fields: restored } = await shown()
      expect(near(restored[0].width, restored[2].width)).toBe(true)
      await backButton().click()
      await expectFields(['README.md', second, third], 0)
      await backButton().click()
      await expectFields(['README.md', second], 1)
      // Was Zurück zeigt, ist die Anordnung des Fensters und wird so gemerkt.
      await waitUntil(
        async () => {
          const stored = await remembered()
          return (
            stored?.active === 1 &&
            JSON.stringify(panesOf(stored.root)) ===
              JSON.stringify([
                { kind: 'file', path: 'README.md' },
                { kind: 'file', path: second }
              ])
          )
        },
        { timeoutMsg: 'layouts.json hat die wiederhergestellte Anordnung nicht.' }
      )

      // Vor geht denselben Weg zurück.
      await expect(forwardButton()).toBeEnabled()
      await forwardButton().click()
      await expectFields(['README.md', second, third], 0)
      await forwardButton().click()
      await expectFields(['README.md', note, second, third], 1)
      await forwardButton().click()
      await expectFields(['README.md', note, third], 1)
      await expect(forwardButton()).toBeDisabled()
    })

    test('verliert beim Zurück und Vor keine Änderungen: Die Detailansicht lässt die Anordnung stehen, erst ✕ am Feld fragt', async () => {
      await openProject()
      await fileRow('README.md').click()
      await openBeside(note, 'Rechts daneben öffnen')
      await expectFields(['README.md', note], 1)
      await expect(editor()).toHaveValue('notiz')
      await inPage(() => {
        const field = document.querySelector('section.field.active textarea')
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      })
      await keys(' neu')
      await expect(find('section.field.active .file-label .dirty')).toBeVisible()
      // Dieselbe Ansicht der Datei: Eine Marke an ihrem Element überlebt nur, wenn nichts neu lädt.
      await inPage(() => (document.querySelectorAll('section.field .file-preview')[1].dataset.e2e = 'gleich'))
      await openBeside(second, 'Darunter öffnen')
      await expectFields(['README.md', note, second], 2)

      // Die Notiz bleibt in ihrem Feld: keine Rückfrage, die Änderungen bleiben.
      await backButton().click()
      await expectFields(['README.md', note], 1)
      await expect(askDialog()).not.toBeAttached()
      await expect(editor()).toHaveValue('notiz neu')
      await expect(find('section.field:nth-of-type(2) .file-preview')).toHaveAttribute('data-e2e', 'gleich')

      // Der Eintrag davor ist README.md in der Detailansicht. Die Anordnung mit der Notiz bleibt
      // dahinter stehen (GLOSSARY.md, Detailansicht): Nichts verlässt ein Feld, also keine Rückfrage.
      const workspaceEditor = () => find('section.field:not(.detail) .file-preview [aria-label="Text der Datei"]')
      await backButton().click()
      await expect(find('.item-detail .file-preview h1')).toContainText('README', innerText)
      await expect(askDialog()).not.toBeAttached()
      await expect(workspaceEditor()).toHaveValue('notiz neu')
      await expect(forwardButton()).toBeEnabled()
      await forwardButton().click()
      await expectFields(['README.md', note], 1)
      await expect(askDialog()).not.toBeAttached()
      await expect(editor()).toHaveValue('notiz neu')
      await expect(find('section.field:nth-of-type(2) .file-preview')).toHaveAttribute('data-e2e', 'gleich')

      // Erst ✕ am Feld der Notiz nähme sie aus der Anordnung: Das fragt; „Abbrechen“ lässt alles stehen.
      const closeNote = () => find('section.field:nth-of-type(2) button[aria-label="Feld schließen"]').click()
      await closeNote()
      await expect(askDialog()).toContainText('ungespeicherte Änderungen', innerText)
      await find('button=Abbrechen', askDialog()).click()
      await expect(askDialog()).not.toBeAttached()
      await expectFields(['README.md', note], 1)
      await expect(editor()).toHaveValue('notiz neu')

      // „Verwerfen“: Das Feld geht, die Datei bleibt, wie sie war.
      await closeNote()
      await find('button=Verwerfen', askDialog()).click()
      await expectFields(['README.md'])
      expect(await readFile(join(project, note), 'utf8')).toBe('notiz')
    })

    test('eine Datei, die es nicht mehr gibt, fällt beim Wiederherstellen weg; ihr Nachbar bekommt den Platz', async () => {
      const gone = 'zurueck-weg.md'
      await writeFile(join(project, gone), 'weg')
      try {
        await openProject()
        await openInWorkspace('README.md')
        await openBeside(gone, 'Rechts daneben öffnen')
        await expectFields(['README.md', gone], 1)
        // Die dritte Datei kommt in ein neues Feld neben dem aktiven (terminal/35).
        await openInWorkspace(third)
        await expectFields(['README.md', gone, third], 2)
        await rm(join(project, gone), { force: true })
        await expect(fileRow(gone)).not.toBeAttached()

        await backButton().click()
        await expectFields(['README.md'])
        await expect(askDialog()).not.toBeAttached()
        const {
          area,
          fields: [only]
        } = await shown()
        expect(near(only.width, area)).toBe(true)
        // Der nächste Schritt zurück zeigt etwas anderes, nicht dieselbe Anordnung noch einmal.
        await backButton().click()
        await expect(find(`h2=${sessionTitles.active}`)).toBeVisible()
        // Vor führt wieder in die Anordnung, dann zur dritten Datei; die gelöschte fehlt auch dort.
        await forwardButton().click()
        await expectFields(['README.md'])
        await forwardButton().click()
        await expectFields(['README.md', third], 1)
      } finally {
        await rm(join(project, gone), { force: true })
      }
    })

    test('rollt der Hauptbereich, ist das aktive Feld nach dem Wiederherstellen im Bild', async () => {
      await openProject()
      await fileRow('README.md').click()
      // Leere Felder rechts, bis die Mindestbreite den Hauptbereich zum Rollen bringt.
      for (let more = 0; more < 8; more += 1) await goTo('splitRight')
      await waitUntil(
        () =>
          inPage(() => {
            const area = document.querySelector('.arrangement')
            return area.scrollWidth > area.clientWidth
          }),
        { timeoutMsg: 'Der Hauptbereich rollt nicht.' }
      )
      // Aktiv wird das erste leere Feld, gleich rechts neben dem README.
      const count = await inPage(() => document.querySelectorAll('section.field').length)
      for (let step = 0; step < count - 2; step += 1) await goTo('paneLeft')
      await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
      const activeInView = () =>
        inPage(() => {
          const area = document.querySelector('.arrangement').getBoundingClientRect()
          const field = document.querySelector('section.field.active').getBoundingClientRect()
          return Math.min(field.right, area.right) - Math.max(field.left, area.left) >= Math.min(field.width, 200) - 1
        })
      const scrollAway = () =>
        inPage(() => {
          const area = document.querySelector('.arrangement')
          area.scrollTo(area.scrollWidth, 0)
        })
      // Die Datei füllt das leere aktive Feld (terminal/35): dieselbe ID, dieselbe Zahl der Felder.
      await openInWorkspace(second)
      await expect(find('section.field:nth-of-type(2) .file-label h1')).toHaveAttribute('title', second)
      await expect(fields()).toHaveCount(count)
      await scrollAway()
      await waitUntil(async () => !(await activeInView()), { timeoutMsg: 'Das aktive Feld rollt nicht aus dem Bild.' })

      await backButton().click()
      await expect(find(`section.field .file-label h1[title="${second}"]`)).not.toBeAttached()
      await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
      await waitUntil(activeInView, { timeoutMsg: 'Das aktive Feld ist nach Zurück nicht im Bild.' })
      await scrollAway()
      await forwardButton().click()
      await expect(find('section.field:nth-of-type(2) .file-label h1')).toHaveAttribute('title', second)
      await waitUntil(activeInView, { timeoutMsg: 'Das aktive Feld ist nach Vor nicht im Bild.' })
    })
  })
})
