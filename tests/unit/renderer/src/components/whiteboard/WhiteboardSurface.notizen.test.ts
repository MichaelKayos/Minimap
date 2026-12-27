import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NOTE_SIZE } from '@src/shared/whiteboard/board'
import { pageKey } from '@src/renderer/src/whiteboard/page'
import { mountWhiteboard } from './WhiteboardSurface.testutil'

enableAutoUnmount(afterEach)
afterEach(() => void vi.restoreAllMocks())

/** Das Whiteboard mit einer Notiz „Idee“ bei 40, 60. */
async function withNote() {
  const board = mountWhiteboard()
  const { wrapper, surface } = board
  const notes = () => wrapper.findAll<HTMLElement>('[role="group"]')
  const field = () => wrapper.find<HTMLTextAreaElement>('textarea[aria-label="Notiz"]')
  async function write(text: string): Promise<void> {
    await field().setValue(text)
    await field().trigger('blur')
    await flushPromises()
  }
  await surface.trigger('dblclick', { clientX: 40, clientY: 60 })
  await flushPromises()
  const focusedAtStart = document.activeElement === field().element
  await write('Idee')
  return { ...board, notes, field, write, focusedAtStart }
}

describe('Notizen auf dem Whiteboard (app-whiteboards/03)', () => {
  it('ein Doppelklick legt sie an der Stelle an, mit dem Fokus darin und ohne Strich', async () => {
    const { notes, strokes, focusedAtStart } = await withNote()
    expect(focusedAtStart).toBe(true)
    expect(notes()).toHaveLength(1)
    expect(notes()[0]!.attributes('aria-label')).toBe('Idee')
    expect(notes()[0]!.element.style.left).toBe('40px')
    expect(notes()[0]!.element.style.top).toBe('60px')
    expect(strokes()).toEqual([])
  })

  it('ein Doppelklick auf die Leiste legt keine an', async () => {
    const { button, field } = await withNote()
    await button('Stift').trigger('dblclick')
    expect(field().exists()).toBe(false)
  })

  it('eine Notiz ohne Text bleibt nicht stehen, weder neu noch geleert', async () => {
    const { surface, notes, write } = await withNote()
    await surface.trigger('dblclick', { clientX: 200, clientY: 200 })
    await flushPromises()
    await write('   ')
    expect(notes()).toHaveLength(1)
    await notes()[0]!.trigger('dblclick')
    await flushPromises()
    await write('')
    expect(notes()).toHaveLength(0)
  })

  it('Enter ändert, Esc beendet nur das Schreiben, Entf löscht; der Fokus bleibt im Whiteboard', async () => {
    const { store, surface, notes, field } = await withNote()
    await notes()[0]!.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(document.activeElement).toBe(field().element)
    await field().setValue('Idee 2')
    field().element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await flushPromises()
    expect(store.shown).toBe(true)
    expect(notes()[0]!.text()).toBe('Idee 2')
    expect(document.activeElement).toBe(notes()[0]!.element)
    await notes()[0]!.trigger('keydown', { key: 'Delete' })
    await flushPromises()
    expect(notes()).toHaveLength(0)
    expect(document.activeElement).toBe(surface.element)
  })

  it('Ziehen verschiebt sie, das Kreuz löscht sie', async () => {
    const { wrapper, notes, strokes } = await withNote()
    const note = notes()[0]!
    await note.trigger('pointerdown', { button: 0, clientX: 50, clientY: 70 })
    await note.trigger('pointermove', { clientX: 80, clientY: 60 })
    expect(note.element.style.left).toBe('70px')
    await note.trigger('pointerup')
    expect([note.element.style.left, note.element.style.top]).toEqual(['70px', '50px'])
    expect(strokes()).toEqual([])
    await wrapper.get('button[aria-label="Notiz löschen"]').trigger('click')
    expect(notes()).toHaveLength(0)
  })

  it('„Rückgängig“ nimmt Löschen, Verschieben, Ändern und Anlegen zurück', async () => {
    const { notes, button, write } = await withNote()
    const state = () => notes().map((note) => [note.text(), note.element.style.left])
    await notes()[0]!.trigger('dblclick')
    await flushPromises()
    await write('Neu')
    await notes()[0]!.trigger('pointerdown', { button: 0, clientX: 0, clientY: 0 })
    await notes()[0]!.trigger('pointermove', { clientX: 10, clientY: 0 })
    await notes()[0]!.trigger('pointerup')
    await notes()[0]!.trigger('keydown', { key: 'Delete' })
    const seen = [state()]
    for (let step = 0; step < 4; step++) {
      await button('Rückgängig').trigger('click')
      seen.push(state())
    }
    expect(seen).toEqual([[], [['Neu', '50px']], [['Neu', '40px']], [['Idee', '40px']], []])
  })

  it('N legt sie in der Mitte an, mit dem Fokus darin; die nächste versetzt, damit beide zu sehen sind', async () => {
    const { surface, wrapper, press, field, write, notes, store } = await withNote()
    await wrapper.get('[aria-label="Idee"]').trigger('keydown', { key: 'Delete' })
    vi.spyOn(surface.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 30, 1000, 600))
    for (const text of ['eins', 'zwei']) {
      await press('n')
      await flushPromises()
      expect(document.activeElement).toBe(field().element)
      await write(text)
    }
    const { width, height } = NOTE_SIZE
    const [x, y] = [500 - width / 2, 300 - height / 2]
    const at = notes().map(({ element }) => [element.style.left, element.style.top])
    expect(at).toEqual([
      [`${x}px`, `${y}px`],
      [`${x + 24}px`, `${y + 24}px`]
    ])
    store.tool = 'laser'
    await flushPromises()
    await press('n')
    await flushPromises()
    expect(field().exists()).toBe(false)
  })

  it('Pfeiltasten verschieben die Notiz mit dem Fokus; „Rückgängig“ nimmt es zurück', async () => {
    const { notes, press, field } = await withNote()
    const place = () => [notes()[0]!.element.style.left, notes()[0]!.element.style.top]
    notes()[0]!.element.focus()
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) await press(key)
    expect(place()).toEqual(['50px', '60px'])
    await press('z', { ctrlKey: true })
    expect(place()).toEqual(['50px', '70px'])
    await press('Enter')
    await flushPromises()
    await field().trigger('keydown', { key: 'ArrowRight' })
    expect(place()).toEqual(['50px', '70px'])
  })

  it('ein Doppelklick beim Schreiben verwirft das Geschriebene nicht', async () => {
    const { notes, field } = await withNote()
    await notes()[0]!.trigger('dblclick')
    await flushPromises()
    await field().setValue('Halb fertig')
    await field().trigger('dblclick')
    await flushPromises()
    expect(field().element.value).toBe('Halb fertig')
  })

  it('wechselt die Seite oder schließt das Whiteboard beim Schreiben, bleibt das Geschriebene auf seiner Seite', async () => {
    const { store, view, wrapper, surface, notes, field } = await withNote()
    await surface.trigger('dblclick', { clientX: 200, clientY: 200 })
    await flushPromises()
    await field().setValue('Halb fertig')
    await view.navigate({ type: 'page', kind: 'archive' })
    await flushPromises()
    expect(notes()).toHaveLength(0)
    expect(field().exists()).toBe(false)
    await view.navigate({ type: 'grid' })
    await flushPromises()
    expect(notes().map((note) => note.text())).toEqual(['Idee', 'Halb fertig'])
    await notes()[1]!.trigger('dblclick')
    await flushPromises()
    await field().setValue('Fertig')
    wrapper.unmount()
    expect(store.boardOf(pageKey({ view: view.view }))?.notes.map(({ text }) => text)).toEqual(['Idee', 'Fertig'])
  })
})
