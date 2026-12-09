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
  waitUntil
} from '../support/harness.mjs'
import { project, backToGrid, menuOf, chooseInEntryMenu, restoreMenus } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Datei neben das Vollbild ziehen', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) => readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const second = 'zweite-notiz.md'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const terminalHost = () => find('.pane:not(.preview) .host')
    const tile = () => find('article.has-live')
    const closeButtons = () => findAll('button[aria-label="Diese Hälfte schließen"]')
    const zone = (side) => find(`[data-zone="${side}"]`)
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

    /** Beginnt, `row` zu ziehen, und bleibt über dem Rand stehen. Loslassen kommt später. */
    async function dragToEdge(row, side) {
      const { content } = await rects()
      const x = side === 'left' ? content.x + 20 : content.x + content.width - 20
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

    test('fügt über das Menü nur in die aktive Hälfte ein', async () => {
      await runInBackground('geteilt8')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      await attachStarted('geteilt8')
      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(previews()).toHaveCount(1)
      try {
        // Aktiv ist die Datei in der zweiten Hälfte: kein Terminal, ausgegraut.
        expect(await menuOf(fileRow(second))).toContainEqual(['In Session einfügen', false])
        // Ein Klick in die Session macht sie aktiv.
        await terminalHost().click()
        await waitUntil(async () =>
          (await menuOf(fileRow(second))).some(([l, enabled]) => l === 'In Session einfügen' && enabled)
        )
        await chooseInEntryMenu('In Session einfügen')
        await waitUntil(async () => (await received('geteilt8')).includes(second))
        expect(await received('geteilt8')).toBe(`\x1b[200~@${second} \x1b[201~`)
      } finally {
        await restoreMenus()
      }
    })

    test('teilt beim Ziehen an den Rand und stellt das Vollbild bei Abbruch wieder her', async () => {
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
      // Schon beim Ziehen: Die Session ist halb und links, die freie Hälfte rechts das Ziel.
      await expect(zone('right')).toBeVisible()
      const now = await rects()
      expect(isHalf(now.session, now.content, 'left')).toBe(true)
      expect(await textOf(zone('right'))).toContain('Hier öffnen')
      expect(await previews().count()).toBe(0)

      // Zone verlassen: wieder Vollbild.
      await pointer.move(before.content.x + before.content.width / 4, 300)
      await waitUntil(async () => (await rects()).session.width === before.content.width)
      // Auf die linke Seite: halbiert nach rechts.
      await pointer.move(before.content.x + 20, 300)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return isHalf(session, content, 'right')
      })
      // Abbruch: außerhalb loslassen, im Baum, der nichts annimmt.
      await pointer.moveTo(find('.explorer'))
      await release()
      await waitUntil(async () => (await rects()).session.width === before.content.width)
      await expect(zone('left')).not.toBeAttached()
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

      // Ist schon geteilt, bewirkt das Ziehen an den Rand nichts.
      await dragToEdge(fileRow(second), 'left')
      await expect(zone('left')).not.toBeAttached()
      // Losgelassen wird im Baum, der nichts annimmt: Am linken Rand läge jetzt das
      // Terminal der Session, und ein echtes Loslassen dort fügte den Pfad ein.
      await pointer.moveTo(find('.explorer'))
      await release()
      expect(await previews().count()).toBe(1)

      // Tastatur nur an die aktive Hälfte: erst die Datei, dann die Session.
      await keys('abc')
      await pause(300)
      expect(await received('geteilt4')).toBe('')
      await terminalHost().click()
      await expect(find('.fullscreen.current')).toBeAttached()
      await keys('x')
      await waitUntil(async () => (await received('geteilt4')).includes('x'))
      expect(await received('geteilt4')).not.toContain('abc')

      // Ein Klick im Baum ersetzt nur die aktive Hälfte, hier die Session: Datei + Datei.
      await fileRow(second).click()
      await waitUntil(async () => (await previews().count()) === 2)
      await expect(find('.fullscreen:not(.hidden)')).not.toBeAttached()
    })

    test('verlässt mit ◀ Raster beide Hälften und lässt die Session angehängt', async () => {
      await runInBackground('geteilt6')
      await openProject()
      await tile().click()
      await attachStarted('geteilt6')
      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(find('.file-preview')).toBeVisible()

      await backToGrid()
      await expect(tile()).toBeVisible()
      expect(await previews().count()).toBe(0)
      // Dieselbe Session öffnet sich wieder im Vollbild, ohne Teilung.
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      const now = await rects()
      expect(now.session.width).toBe(now.content.width)
      expect(await previews().count()).toBe(0)
    })

    test('verschiebt den Teiler bis höchstens 15 % und beginnt jede Teilung bei 50/50', async () => {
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
      // Auch nicht, solange die freie Hälfte erst das Ziel ist.
      await expect(divider()).not.toBeAttached()
      await release()
      await expect(find('.file-preview')).toBeVisible()
      await expect(divider()).toBeVisible()

      // Teiler auf 30 %: Die Session links schmaler, die Datei rechts breiter.
      await dragDivider(0.3)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 30
      })
      let now = await rects()
      expect(share(now.previews[0], now.content)).toBe(70)
      expect(Math.abs(now.previews[0].x - (now.content.x + now.content.width * 0.3))).toBeLessThanOrEqual(2)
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

      // Über die Grenze hinaus: Der Teiler bleibt bei 15 % stehen, auf beiden Seiten.
      await dragDivider(0.02)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 15
      })
      expect(share((await rects()).previews[0], now.content)).toBe(85)
      await dragDivider(0.99)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 85
      })
      expect(share((await rects()).previews[0], now.content)).toBe(15)

      // Tastatursteuerung behält den Fokus am Teiler, auch neben einem Terminal.
      await inPage(() =>
        document.querySelector('[role="separator"]:not([aria-controls="environment-explorer"])').focus()
      )
      await keys(Key.Home)
      await expect(divider()).toHaveAttribute('aria-valuenow', '15')
      await keys(Key.ArrowRight)
      await expect(divider()).toHaveAttribute('aria-valuenow', '18')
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
