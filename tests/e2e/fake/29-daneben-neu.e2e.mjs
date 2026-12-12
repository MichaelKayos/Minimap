// „Daneben“ bietet „Neue Session“ und „Neues Terminal“ (terminal/56): Karte wählen, dann eine
// Seite mit Pfeiltaste; oder die Karte an einen Rand ziehen. Die Shell ist in der E2E
// `tests/e2e/fixtures/fake-shell.cjs`. Den Start einer neuen Session an jeder Seite und die
// Sperre ohne Claude Code prüfen die Unit-Tests (`drag.new.test.ts`, `SessionPicker.test.ts`).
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
import { nordlicht } from './support/nordlicht.mjs'
import { goTo, sidebarTab } from './support/shared.mjs'

nordlicht(({ openProject }) => {
  test('„Daneben“ öffnet ein bestehendes Terminal, ohne einen zweiten Prozess zu starten', async () => {
    await openProject()
    await find('.new-actions button.new-terminal').click()
    await expect(find('.shell-pane')).toBeVisible()
    await waitUntil(async () => (await inPage(() => window.minimap.shell.kept())).length === 1)
    const [shell] = await inPage(() => window.minimap.shell.kept())
    expect(shell).toBeDefined()
    await goTo('closePane')
    await expect(find('.raster article.shell')).toBeVisible()

    await sidebarTab('explorer').click()
    await find('[role="treeitem"][title="README.md"]').click()
    await find('.file-preview .split-session').click()
    const terminal = find(`[data-shell="${shell?.shellId}"]`)
    await expect(terminal).toHaveAttribute('aria-disabled', 'false')
    await terminal.click()
    await find('.placement button[data-edge="right"]').click()
    await expect(findAll('section.field')).toHaveCount(2)
    await expect(find('section.field.active .shell-pane')).toBeVisible()
    expect((await inPage(() => window.minimap.shell.kept())).map(({ shellId }) => shellId)).toEqual([shell?.shellId])
  })

  test('„Neues Terminal“ aus „Daneben“: mit Pfeiltaste unter das Feld, gezogen an den linken Rand', async () => {
    const popup = () => find('//*[@role="dialog"][.//h1[normalize-space(.)="Daneben öffnen"]]')
    const fields = () => findAll('section.field')
    const newCard = (what) => find(`[data-new="${what}"]`)

    await openProject()
    // Der Reiter der Seitenleiste bleibt, wie ihn der Fall davor ließ (etwa „Sessions“ nach 22).
    await sidebarTab('explorer').click()
    await find('[role="treeitem"][title="README.md"]').click()
    await expect(find('.file-preview')).toBeVisible()
    await expect(fields()).toHaveCount(1)

    // Vorn die beiden neuen Karten, vor allen Sessions.
    await findAll('button.split-session').nth(0).click()
    await expect(popup()).toBeVisible()
    const order = await inPage(() =>
      [...document.querySelectorAll('[role="dialog"] article.card')]
        .slice(0, 2)
        .map((card) => card.getAttribute('data-new'))
    )
    expect(order).toEqual(['session', 'shell'])
    await expect(newCard('session')).toHaveAttribute('aria-disabled', 'false')

    // Wählen, dann ↓: Die Shell kommt in ein neues Feld unter dem Ausgangsfeld, das aktiv wird.
    await newCard('shell').click()
    await expect(find('.placement button[data-edge="bottom"]')).toBeEnabled()
    await keys(Key.ArrowDown)
    await expect(popup()).not.toBeAttached()
    await expect(fields()).toHaveCount(2)
    await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
    await expect(find('.shell-pane', fields().nth(1))).toBeVisible()
    const boxes = await inPage(() =>
      [...document.querySelectorAll('section.field')].map((field) => {
        const { y, height } = field.getBoundingClientRect()
        return { y: Math.round(y), height: Math.round(height) }
      })
    )
    expect(boxes[1].y).toBe(boxes[0].y + boxes[0].height)

    // Die Karte an den Rand gezogen: wie gewählt und mit einer Seite bestätigt.
    await findAll('button.split-session').nth(0).click()
    const content = await inPage(() => {
      const { x, y, height } = document.querySelector('.content')?.getBoundingClientRect() ?? { x: 0, y: 0, height: 0 }
      return { x: Math.round(x), y: Math.round(y + height / 4) }
    })
    await pointer.moveTo(newCard('shell'))
    await pointer.down()
    await pointer.moveBy(12, 0)
    await pointer.move(content.x + 40, content.y)
    await pause(100)
    await expect(popup()).not.toBeVisible()
    await releaseInput()
    await expect(fields()).toHaveCount(3)
    await expect(findAll('.shell-pane')).toHaveCount(2)
    await expect(fields().nth(0)).toHaveClass(/\bactive\b/)
    await expect(find('.shell-pane', fields().nth(0))).toBeVisible()
  })
})
