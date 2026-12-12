import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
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
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { project, backToGrid, sidebarTab, treeRow } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Session aus dem Raster-Popup daneben ziehen', () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const received = (attachId) => readFile(join(e2eRoot, `eingabe-${attachId}`), 'utf8')
    const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
    const tileOf = (title) => find(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const card = (number) => find(`[data-session="${idOf(number)}"]`)
    const popup = () => find('//*[@role="dialog"][.//h1[normalize-space(.)="Daneben öffnen"]]')
    const pickerButtons = () => findAll('button.split-session')
    /** Die Felder der Anordnung, in ihrer Reihenfolge im Baum (app-rahmen/38). */
    const fields = () => findAll('section.field')
    const zone = (side) => find(`[data-zone="${side}"]`)
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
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

    /** Der Hauptbereich und die Felder von links nach rechts, mit dem, was sie zeigen. */
    const rects = () =>
      inPage(() => {
        const box = (element) => {
          const rect = element?.getBoundingClientRect()
          return rect && { x: Math.round(rect.x), width: Math.round(rect.width) }
        }
        const shows = (field) =>
          field.querySelector('.reading')
            ? 'reading'
            : field.querySelector('.file-preview')
              ? 'file'
              : field.querySelector('.fullscreen')
                ? 'terminal'
                : 'empty'
        return {
          content: box(document.querySelector('.content')),
          fields: [...document.querySelectorAll('section.field')].map((field) => ({
            ...box(field),
            shows: shows(field)
          }))
        }
      })

    const isHalf = (box, content, side) =>
      Math.abs(box.width * 2 - content.width) <= 2 &&
      Math.abs(box.x - (side === 'left' ? content.x : content.x + content.width / 2)) <= 2

    /** Beginnt, die Kachel zu ziehen, und bleibt über der Randzone des Feldes stehen. */
    async function dragCardToEdge(number, side) {
      const { content } = await rects()
      const x = side === 'left' ? content.x + 80 : content.x + content.width - 80
      await pointer.moveTo(card(number))
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(x, 300)
      await pause(100)
    }

    const release = () => releaseInput()

    async function openFirst() {
      await runInBackground()
      await openProject()
      await tileOf(sessionTitles.finished).click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await attachStarted('popup03')
    }

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
    })

    test('graut die offene Session aus und lässt sie nicht ziehen', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await expect(card(3)).toHaveAttribute('aria-disabled', 'true')
      await expect(card(3)).toHaveAttribute('draggable', 'false')
      await expect(card(1)).toHaveAttribute('aria-disabled', 'false')

      await dragCardToEdge(3, 'right')
      await expect(zone('right')).not.toBeAttached()
      await release()
      await expect(fields()).toHaveCount(1)
      await keys(Key.Escape)
    })

    test('teilt zwei Sessions; der Session-Baum zeigt eine davon in der Detailansicht', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await dragCardToEdge(1, 'right')
      // Das Popup ist weg, über dem Feld die Vorschau; geteilt wird erst beim Loslassen.
      await expect(popup()).not.toBeVisible()
      await expect(zone('right')).toBeVisible()
      await expect(find('.zone-target[data-target="right"]')).toBeVisible()
      await expect(fields()).toHaveCount(1)
      await release()

      await expect(fields()).toHaveCount(2)
      await expect(popup()).not.toBeAttached()
      await attachStarted('popup01')
      const split = await rects()
      expect(isHalf(split.fields[0], split.content, 'left')).toBe(true)
      expect(isHalf(split.fields[1], split.content, 'right')).toBe(true)
      // Der Knopf steht in jeder Kopfzeile und bleibt bedienbar: Es gibt immer Platz zum Teilen (app-rahmen/38).
      const buttons = pickerButtons()
      await expect(buttons).toHaveCount(2)
      for (const button of await buttons.all()) {
        await expect(button).not.toHaveAttribute('aria-disabled', 'true')
        await expect(button).toBeEnabled()
      }

      // Das neue Feld ist aktiv.
      await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
      await keys('x')
      await waitUntil(async () => (await received('popup01')).includes('x'))
      expect(await received('popup03')).toBe('')
      // Dieselbe Session erscheint allein und behält ihr Terminal.
      await sidebarTab('sessions').click()
      try {
        await treeRow(sessionTitles.finished).click({ force: true })
        await expect(find('.item-detail .pane')).toBeVisible()
        await expect(fields()).toHaveCount(2)
        await keys('k')
        await waitUntil(async () => (await received('popup03')).includes('k'))
        expect(await received('popup01')).not.toContain('k')
        await find('button*=Workspace').click()
        expect(await rects()).toEqual(split)
        await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
      } finally {
        await sidebarTab('explorer').click()
      }

      // Im Popup sind jetzt beide Sessions ausgegraut.
      await pickerButtons().nth(0).click()
      await expect(card(1)).toHaveAttribute('aria-disabled', 'true')
      await expect(card(3)).toHaveAttribute('aria-disabled', 'true')
      await keys(Key.Escape)
      await expect(popup()).not.toBeAttached()

      // ✕ des zweiten Feldes: Das erste ist wieder Vollbild, die andere Session bleibt angehängt.
      await findAll('button[aria-label="Feld schließen"]').nth(1).click()
      await expect(fields()).toHaveCount(1)
      const whole = await rects()
      expect(whole.fields[0].width).toBe(whole.content.width)
      await backToGrid()
      await expect(find('.live', tileOf(sessionTitles.review))).toBeAttached()
    })

    test('teilt Datei + Session und öffnet eine Session außerhalb des Hintergrunds als Leseansicht', async () => {
      await runInBackground()
      await openProject()
      await fileRow('README.md').click()
      await expect(find('.file-preview')).toBeVisible()
      await pickerButtons().nth(0).click()
      await dragCardToEdge(3, 'left')
      await release()
      await expect(fields()).toHaveCount(2)
      await attachStarted('popup03')
      let now = await rects()
      expect(now.fields.map(({ shows }) => shows)).toEqual(['terminal', 'file'])
      expect(isHalf(now.fields[1], now.content, 'right')).toBe(true)
      expect(isHalf(now.fields[0], now.content, 'left')).toBe(true)
      await backToGrid()

      // „Workspace öffnen“ bringt die Anordnung zurück, das Feld der Session bleibt aktiv (app-rahmen/43);
      // die Datei geht mit ✕. Die Kachel zeigte die Session allein in der Detailansicht.
      await find('button.open-layout').click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await expect(fields()).toHaveCount(2)
      await expect(fields().nth(0)).toHaveClass(/\bactive\b/)
      await findAll('button[aria-label="Feld schließen"]').nth(1).click()
      await expect(fields()).toHaveCount(1)

      // Session 2 läuft in einem fremden Terminal: Leseansicht.
      await pickerButtons().nth(0).click()
      await dragCardToEdge(2, 'right')
      await release()
      await expect(find('.reading')).toBeVisible()
      now = await rects()
      expect(now.fields.map(({ shows }) => shows)).toEqual(['terminal', 'reading'])
      expect(isHalf(now.fields[1], now.content, 'right')).toBe(true)
      expect(isHalf(now.fields[0], now.content, 'left')).toBe(true)
    })

    test('wählt im Popup eine Seite des Feldes, aus dem es kam, auch unten', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await card(1).click()
      await expect(find('.placement button[data-edge="bottom"]')).toBeEnabled()
      await find('.placement button[data-edge="bottom"]').click()
      await expect(fields()).toHaveCount(2)
      await attachStarted('popup01')
      const boxes = await inPage(() =>
        [...document.querySelectorAll('section.field')].map((field) => {
          const { y, height } = field.getBoundingClientRect()
          return { y: Math.round(y), height: Math.round(height) }
        })
      )
      // Untereinander, je die Hälfte der Höhe.
      expect(boxes[1].y).toBe(boxes[0].y + boxes[0].height)
      expect(Math.abs(boxes[0].height - boxes[1].height)).toBeLessThanOrEqual(1)
      await expect(find('[role="separator"][aria-orientation="horizontal"]')).toBeVisible()
    })
  })
})
