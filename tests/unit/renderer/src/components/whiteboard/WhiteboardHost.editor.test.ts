// „Im Editor öffnen“ (gemeinsames-system.md, Entscheidungen 5 und 6): Der Beitrag `boardEditor` kommt aus einer
// Erweiterung; hier steht an seiner Stelle eine Funktion, die sich Aufrufe merkt.
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BoardEditor } from '@src/renderer/src/frame/plugin-slots'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { board, entry, withFiles } from './WhiteboardHost.testutil'

enableAutoUnmount(afterEach)
afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

const skizze = { path: entry('Skizze').path, name: 'Skizze' }

/** Die Fläche mit der geöffneten „Skizze“; `opens`: was die Erweiterung antwortet. */
type Shown = Awaited<ReturnType<BoardEditor>>

async function withEditor(opens: () => Promise<Shown> = () => Promise.resolve('shown')) {
  const app = await withFiles({ skizze: { file: entry('Skizze'), board: board('s1') } })
  const editor = vi.fn((_board: { path: string; name: string }) => opens())
  const slot = vi.spyOn(usePluginSlotsStore(), 'boardEditor', 'get').mockReturnValue(editor)
  const toEditor = () => app.wrapper.find('button[aria-label="Im Editor öffnen"]')
  const click = async () => {
    await toEditor().trigger('click')
    await flushPromises()
  }
  return { ...app, editor, slot, toEditor, click }
}

describe('Im Editor öffnen', () => {
  it('steht nur auf der leeren Fläche und nur mit der Erweiterung', async () => {
    const { store, slot, toEditor, wrapper } = await withEditor()
    expect(toEditor().exists()).toBe(false)
    store.openBlank()
    await flushPromises()
    expect(toEditor().exists()).toBe(true)
    // Ohne Zeichnung und Datei gibt es nichts zu öffnen.
    expect(toEditor().attributes()).toHaveProperty('disabled')
    slot.mockReturnValue(undefined)
    store.openBlank()
    store.tool = 'arrow'
    await wrapper.vm.$forceUpdate()
    await flushPromises()
    expect(toEditor().exists()).toBe(false)
  })

  it('ein gespeichertes Board: Der Editor bekommt Pfad und Namen, danach schließt die Fläche', async () => {
    const { pick, click, editor, store, saves } = await withEditor()
    await pick('Skizze')
    await click()
    expect(editor).toHaveBeenCalledExactlyOnceWith(skizze)
    expect(saves).toEqual([])
    expect(store.shown).toBe(false)
  })

  it('Ungesichertes steht vorher in der Datei', async () => {
    const { pick, click, drag, editor, saves, answers, store } = await withEditor()
    await pick('Skizze')
    await drag([0, 0], [50, 50])
    answers.push(entry('Skizze', { version: 'v2' }))
    await click()
    expect(saves).toMatchObject([{ target: { kind: 'file', path: skizze.path } }])
    expect(saves[0]!.board.strokes).toHaveLength(2)
    expect(editor).toHaveBeenCalledExactlyOnceWith(skizze)
    expect(store.shown).toBe(false)
  })

  it('ein neues Board fragt nach dem Namen; „Abbrechen“ lässt alles, wie es ist', async () => {
    const { store, drag, click, wrapper, editor, answers, strokes, word } = await withEditor()
    store.openBlank()
    await flushPromises()
    await drag([0, 0], [50, 50])
    await click()
    const dialog = () => wrapper.find('dialog.whiteboard-save')
    dialog().element.dispatchEvent(new Event('cancel', { cancelable: true }))
    await flushPromises()
    expect(dialog().exists()).toBe(false)
    expect(editor).not.toHaveBeenCalled()
    expect([store.shown, strokes().length, word()]).toEqual([true, 1, 'Nicht gespeichert'])
    // Danach lässt sich weiterzeichnen.
    await drag([0, 0], [70, 70])
    expect(strokes()).toHaveLength(2)

    answers.push(entry('Skizze'))
    await click()
    await dialog().get('input').setValue('Skizze')
    await dialog().get('form').trigger('submit')
    await flushPromises()
    expect(editor).toHaveBeenCalledExactlyOnceWith(skizze)
    expect(store.shown).toBe(false)
  })

  it('scheitert das Speichern, bleibt die Fläche mit dem Grund', async () => {
    const { pick, drag, click, editor, answers, store, wrapper } = await withEditor()
    await pick('Skizze')
    await drag([0, 0], [50, 50])
    answers.push({ reason: 'failed' })
    await click()
    expect(editor).not.toHaveBeenCalled()
    expect(store.shown).toBe(true)
    expect(wrapper.find('.tools [role="alert"]').exists()).toBe(true)
  })

  it('sagt das Board im Editor nein oder lädt der Editor nicht, bleibt die Fläche', async () => {
    for (const opens of [() => Promise.resolve('stayed' as const), () => Promise.reject(new Error('Teil fehlt'))]) {
      const { pick, click, store, strokes, wrapper } = await withEditor(opens)
      await pick('Skizze')
      await click()
      expect([store.shown, store.blank, strokes().length]).toEqual([true, true, 1])
      wrapper.unmount()
    }
  })

  it('außen gelöscht: Die Fläche bleibt mit dem Grund, und die letzte Kopie lässt sich wieder speichern', async () => {
    const { pick, click, disk, store, strokes, word, wrapper, saves, answers, saveButton, answer } = await withEditor(
      () => Promise.resolve('unreadable')
    )
    await pick('Skizze')
    disk.clear()
    await click()
    expect([store.shown, strokes().length, word()]).toEqual([true, 1, 'Nicht gespeichert'])
    expect(wrapper.get('.tools [role="alert"]').text()).toContain('Den Eintrag oder seinen Ordner gibt es')
    answers.push({ reason: 'changed' }, { reason: 'changed' }, entry('Skizze', { version: 'v2' }))
    await saveButton().trigger('click')
    await flushPromises()
    await answer('overwrite')
    expect(saves.at(-1)).toMatchObject({ target: { version: null }, board: { strokes: [{ id: 's1' }] } })
    expect(word()).toBe('Gespeichert')
  })

  it('solange der Editor öffnet, nimmt die Fläche nichts an', async () => {
    let answer = (_shown: Shown): void => {}
    const { pick, click, press, drag, store, strokes, surface } = await withEditor(
      () => new Promise((resolve) => (answer = resolve))
    )
    await pick('Skizze')
    await drag([0, 0], [50, 50])
    await press('z', { ctrlKey: true })
    await click()
    expect(surface.attributes()).toHaveProperty('inert')
    await press('Escape')
    await press('n')
    expect([store.shown, strokes().length]).toEqual([true, 1])
    answer('stayed')
    await flushPromises()
    expect(surface.attributes()).not.toHaveProperty('inert')
    expect(store.shown).toBe(true)
  })
})
