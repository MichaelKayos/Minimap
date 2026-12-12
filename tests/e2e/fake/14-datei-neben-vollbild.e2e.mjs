import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  Key,
  expect,
  find,
  findAll,
  inPage,
  keys,
  pause,
  pointer,
  releaseInput,
  test,
  textOf,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { project, backToGrid, menuOf, chooseInEntryMenu, enabledInsert, restoreMenus } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { openInWorkspace } from './support/workspace-fields.mjs'

nordlicht(({ openProject }) => {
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
})
