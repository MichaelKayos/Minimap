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
  waitUntil
} from '../support/harness.mjs'
import { project, backToGrid, sidebarTab, treeRow } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Session aus dem Raster-Popup daneben ziehen', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) => readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
    const tileOf = (title) => find(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const card = (number) => find(`[data-session="${idOf(number)}"]`)
    const popup = () => find('[role="dialog"][aria-label="Session daneben öffnen"]')
    const pickerButtons = () => findAll('button.split-session')
    const secondHalf = () => find('.second-half')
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

    const rects = () =>
      inPage(() => {
        const box = (element) => {
          const rect = element?.getBoundingClientRect()
          return rect && { x: Math.round(rect.x), width: Math.round(rect.width) }
        }
        return {
          content: box(document.querySelector('.content')),
          first: box(document.querySelector('.fullscreen:not(.second-half):not(.hidden)')),
          second: box(document.querySelector('.second-half')),
          reading: box(document.querySelector('.reading')),
          preview: box(document.querySelector('.file-preview'))
        }
      })

    const isHalf = (box, content, side) =>
      Math.abs(box.width * 2 - content.width) <= 2 &&
      Math.abs(box.x - (side === 'left' ? content.x : content.x + content.width / 2)) <= 2

    /** Beginnt, die Kachel zu ziehen, und bleibt über dem Rand stehen. */
    async function dragCardToEdge(number, side) {
      const { content } = await rects()
      const x = side === 'left' ? content.x + 20 : content.x + content.width - 20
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
      const now = await rects()
      expect(now.first.width).toBe(now.content.width)
      await release()
      await expect(secondHalf()).not.toBeAttached()
      await keys(Key.Escape)
    })

    test('teilt zwei Sessions und aktiviert über den Session-Baum die andere Hälfte', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await dragCardToEdge(1, 'right')
      // Das Popup ist weg, die offene Ansicht schon halbiert und die freie Hälfte das Ziel.
      await expect(popup()).not.toBeVisible()
      await expect(zone('right')).toBeVisible()
      const hovering = await rects()
      expect(isHalf(hovering.first, hovering.content, 'left')).toBe(true)
      await release()

      await expect(secondHalf()).toBeVisible()
      await expect(popup()).not.toBeAttached()
      await attachStarted('popup01')
      const split = await rects()
      expect(isHalf(split.first, split.content, 'left')).toBe(true)
      expect(isHalf(split.second, split.content, 'right')).toBe(true)
      // Der Knopf ist in beiden Kopfzeilen ausgegraut, bleibt aber erreichbar und nennt den Grund (U25).
      const buttons = pickerButtons()
      await expect(buttons).toHaveCount(2)
      for (const button of await buttons.all()) {
        await expect(button).toHaveAttribute('aria-disabled', 'true')
        const reason = await button.evaluate(
          (element) => document.getElementById(element.getAttribute('aria-describedby'))?.textContent ?? ''
        )
        expect(reason).toBe('Es sind bereits zwei Hälften geöffnet.')
      }

      // Die neue Hälfte ist aktiv.
      await expect(find('.second-half.current')).toBeAttached()
      await keys('x')
      await waitUntil(async () => (await received('popup01')).includes('x'))
      expect(await received('popup03')).toBe('')
      // Die bereits daneben geöffnete Session bleibt in ihrer Hälfte: Ihr Klick im Session-Baum aktiviert sie dort.
      await sidebarTab('sessions').click()
      try {
        await treeRow(sessionTitles.finished).click()
        await expect(find('.fullscreen.current:not(.second-half)')).toBeAttached()
        await expect(secondHalf()).toBeVisible()
        expect(await rects()).toEqual(split)
        await keys('k')
        await waitUntil(async () => (await received('popup03')).includes('k'))
        expect(await received('popup01')).not.toContain('k')
      } finally {
        await sidebarTab('explorer').click()
      }

      // ✕ der zweiten Hälfte: Die erste ist wieder Vollbild, die andere bleibt angehängt.
      await findAll('button[aria-label="Diese Hälfte schließen"]').nth(1).click()
      await expect(secondHalf()).not.toBeAttached()
      const whole = await rects()
      expect(whole.first.width).toBe(whole.content.width)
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
      await expect(secondHalf()).toBeVisible()
      await attachStarted('popup03')
      let now = await rects()
      expect(isHalf(now.preview, now.content, 'right')).toBe(true)
      expect(isHalf(now.second, now.content, 'left')).toBe(true)
      await backToGrid()

      // Session 2 läuft in einem fremden Terminal: Leseansicht.
      await tileOf(sessionTitles.finished).click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await pickerButtons().nth(0).click()
      await dragCardToEdge(2, 'right')
      await release()
      await expect(find('.reading')).toBeVisible()
      now = await rects()
      expect(isHalf(now.reading, now.content, 'right')).toBe(true)
      expect(isHalf(now.first, now.content, 'left')).toBe(true)
    })
  })
})
