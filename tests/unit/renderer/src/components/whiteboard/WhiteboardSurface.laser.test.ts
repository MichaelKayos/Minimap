import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { withNote, emptyBoard } from '@src/shared/whiteboard/board'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { pageKey } from '@src/renderer/src/whiteboard/page'
import { mountWhiteboard } from './WhiteboardSurface.testutil'

enableAutoUnmount(afterEach)
afterEach(() => document.body.replaceChildren())

/** Das Whiteboard mit dem Laserpointer und ein Feld der App mit dem Fokus. */
async function overField() {
  const board = mountWhiteboard('laser')
  const field = document.body.appendChild(document.createElement('div'))
  field.tabIndex = 0
  const received: string[] = []
  field.addEventListener('keydown', (event) => received.push(event.key))
  field.focus()
  await flushPromises()
  return { ...board, field, received }
}

describe('Whiteboard mit dem Laserpointer (app-whiteboards/04)', () => {
  it('Tasten gehen an die App; dem Whiteboard gehören sie nur mit dem Fokus darin', async () => {
    const { store, button, press, received } = await overField()
    expect(useOverlaysStore().stack).toEqual([])
    for (const key of ['p', 'a', 'Escape']) await press(key)
    expect([store.shown, store.tool, received]).toEqual([true, 'laser', ['p', 'a', 'Escape']])
    button('Laserpointer').element.focus()
    await press('p')
    expect(store.tool).toBe('pen')
    expect(useOverlaysStore().stack).toHaveLength(1)
    await press('l')
    expect(useOverlaysStore().stack).toEqual([])
    await press('Escape')
    expect(store.shown).toBe(false)
  })

  it('der Stift holt den Fokus aus der App in die Fläche', async () => {
    const { store, surface } = await overField()
    store.tool = 'pen'
    await flushPromises()
    expect(document.activeElement).toBe(surface.element)
  })

  it('zeichnet nichts, sperrt die Farben, und Notizen nehmen nichts an', async () => {
    const { store, view, wrapper, surface, button, drag, strokes } = await overField()
    store.draw(pageKey({ view: view.view }), withNote(emptyBoard, { x: 0, y: 0, text: 'Idee' }))
    await flushPromises()
    await drag([0, 0], [90, 90])
    expect(strokes()).toEqual([])
    expect(button('Rot').attributes()).toHaveProperty('disabled')
    const note = wrapper.get<HTMLElement>('[role="group"]')
    expect(note.element.closest('[inert]')).not.toBeNull()
    store.tool = 'pen'
    await flushPromises()
    expect(note.element.closest('[inert]')).toBeNull()
    note.element.focus()
    store.tool = 'laser'
    await flushPromises()
    expect(document.activeElement).toBe(surface.element)
  })

  it('Rollen und Doppelklick gehen an die App: kein Halt beim Rad, keine Notiz', async () => {
    const { wrapper, surface } = await overField()
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100 })
    surface.element.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(false)
    expect(surface.classes()).toContain('through')
    await surface.trigger('dblclick', { clientX: 40, clientY: 60 })
    await flushPromises()
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('wechselt die Seite, wechselt die Zeichnung mit', async () => {
    const { store, view, strokes, drag } = await overField()
    store.tool = 'pen'
    await flushPromises()
    await drag([0, 0], [50, 50])
    store.tool = 'laser'
    await view.navigate({ type: 'page', kind: 'archive' })
    expect(strokes()).toEqual([])
    await view.navigate({ type: 'grid' })
    expect(strokes()).toEqual(['M0,0 L50,50'])
  })
})
