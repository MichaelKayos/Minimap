import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import type { WhiteboardSave } from '@src/shared/whiteboard/saved'
import { board, entry, page, withFiles } from './WhiteboardHost.testutil'

enableAutoUnmount(afterEach)
afterEach(() => document.body.replaceChildren())

/** Speichern, das erst antwortet, wenn der Test es sagt. */
function slowSaves() {
  const requests: WhiteboardSave[] = []
  const waiting: ((answer: unknown) => void)[] = []
  const save = (request: WhiteboardSave) => {
    requests.push(request)
    return new Promise((resolve) => waiting.push(resolve))
  }
  const finish = async (answer: unknown) => {
    waiting.shift()!(answer)
    await flushPromises()
  }
  return { requests, save, finish }
}
const sessions = () => ({ a: { file: entry('Sessions', { page: page('grid') }), board: board('s1', 's2') } })
const GRID = '{"kind":"grid"}'
const save = { ctrlKey: true }

describe('Whiteboard: Änderungen gewinnen gegen eine Datei, die kurz fehlte', () => {
  it('die Datei fehlt, ein Strich geht, die Datei ist wieder da: Speichern schreibt den eigenen Stand', async () => {
    const { store, view, settle, disk, strokes, saves, answers, press, word } = await withFiles(sessions())
    const file = disk.get('a')!
    disk.clear()
    await view.navigate({ type: 'page', kind: 'archive' })
    await settle()
    await view.navigate({ type: 'grid' })
    await settle()
    expect(word()).toBe('Nicht gespeichert')
    const shown = store.boardOf(GRID)!
    store.draw(GRID, { ...shown, strokes: shown.strokes.slice(1) })
    disk.set('a', file)
    answers.push(entry('Sessions', { version: 'v2' }))
    await press('s', save)
    await settle()
    expect(saves[0]!.board.strokes.map(({ id }) => id)).toEqual(['s2'])
    expect(saves[0]!.target).toMatchObject({ kind: 'file', version: 'v1' })
    await flushPromises()
    expect([strokes().length, word()]).toEqual([1, 'Gespeichert'])
  })

  it('außen umbenannt: Die Zeichnung bleibt an ihrer Datei und schreibt unter dem neuen Namen', async () => {
    const { settle, disk, drag, saves, answers, press, name } = await withFiles(sessions())
    disk.set('a', { file: entry('Neu', { page: page('grid') }), board: board('s1', 's2') })
    await drag([0, 0], [50, 50])
    answers.push(entry('Neu', { version: 'v2' }))
    await press('s', save)
    await settle()
    expect(saves[0]!.target).toMatchObject({ kind: 'file', path: 'Whiteboards/Neu.canvas', version: 'v1' })
    expect([saves[0]!.board.strokes.length, name()]).toEqual([3, 'Neu'])
  })

  it('ihre Datei lässt sich nicht lesen: Sie gilt nicht als gelöscht, der Grund steht da, nichts entsteht daneben', async () => {
    const { settle, disk, unreadable, drag, saves, press, wrapper, view } = await withFiles(sessions())
    const { file } = disk.get('a')!
    disk.clear()
    unreadable.push({ path: file.path, name: file.name, reason: 'failed' })
    await drag([0, 0], [50, 50])
    await press('s', save)
    await settle()
    expect(saves).toEqual([])
    expect(wrapper.get('.tools [role="alert"]').text()).toBe('Das ging nicht.')
    // Der Grund gehört zu dieser Seite.
    unreadable.length = 0
    await view.navigate({ type: 'page', kind: 'archive' })
    await settle()
    expect(wrapper.find('.tools [role="alert"]').exists()).toBe(false)
  })
})

describe('Whiteboard: laufendes Speichern', () => {
  it('das Fenster wartet darauf, auch wenn das Whiteboard schon aus ist', async () => {
    const slow = slowSaves()
    const { store, drag, press, leaveWindow } = await withFiles({}, { save: slow.save })
    await drag([0, 0], [50, 50])
    await press('s', save)
    await flushPromises()
    await press('Escape')
    await flushPromises()
    expect(store.shown).toBe(false)
    const answers = leaveWindow()
    await flushPromises()
    expect(answers()).toEqual([])
    await slow.finish(entry('Sessions'))
    expect(answers()).toEqual([true])
  })

  it('scheitert es dabei, fragt das Fenster mit dem Grund; „Speichern“ versucht es noch einmal', async () => {
    const slow = slowSaves()
    const { store, drag, press, leaveWindow, editing, answer } = await withFiles({}, { save: slow.save })
    await drag([0, 0], [50, 50])
    await press('s', save)
    await flushPromises()
    store.close()
    await flushPromises()
    const answers = leaveWindow()
    await flushPromises()
    await slow.finish({ reason: 'no-space' })
    expect(editing.asking?.detail).toBe('Es ist kein Speicherplatz mehr frei.')
    await answer('save')
    expect(slow.requests).toHaveLength(2)
    await slow.finish(entry('Sessions'))
    expect(answers()).toEqual([true])
  })

  it('was während des Speicherns auf der leeren Fläche dazukommt, fragt vor dem Schließen', async () => {
    const slow = slowSaves()
    const { store, drag, press, editing, answer, wrapper } = await withFiles({}, { save: slow.save })
    store.openBlank()
    await flushPromises()
    await drag([0, 0], [50, 50])
    await press('s', save)
    await wrapper.get('dialog form').trigger('submit')
    await wrapper.get('dialog form').trigger('submit')
    expect(slow.requests).toHaveLength(1)
    store.draw('blank', { ...store.boardOf('blank')!, notes: [{ id: 'n', x: 0, y: 0, text: 'Neu' }] })
    await slow.finish(entry('Skizze'))
    expect(wrapper.find('dialog').exists()).toBe(false)
    await press('Escape')
    await flushPromises()
    expect(editing.asking).toBeDefined()
    await answer('save')
    expect(slow.requests[1]!.board.notes).toHaveLength(1)
    await slow.finish(entry('Skizze', { version: 'v2' }))
    expect(store.shown).toBe(false)
  })

  it('zweites Speichern derselben Seite folgt auf das erste; eine andere Seite speichert daneben', async () => {
    const slow = slowSaves()
    const { drag, press, view, settle, word } = await withFiles({}, { save: slow.save })
    await drag([0, 0], [50, 50])
    await press('s', save)
    await settle()
    await drag([0, 0], [70, 70])
    await press('s', save)
    await settle()
    expect(slow.requests).toHaveLength(1)
    await view.navigate({ type: 'page', kind: 'archive' })
    await settle()
    await drag([0, 0], [50, 50])
    await press('s', save)
    await settle()
    expect(slow.requests.map(({ target }) => 'page' in target && target.page?.title)).toEqual(['Sessions', 'Archiv'])
    await slow.finish(entry('Sessions'))
    await settle()
    expect(slow.requests[2]!.board.strokes).toHaveLength(2)
    expect(word()).toBe('Nicht gespeichert')
  })

  it('ein Fehler einer Seite steht nicht auf einer anderen, aber noch da, wenn man zurückkommt', async () => {
    const slow = slowSaves()
    const { drag, press, view, settle, wrapper } = await withFiles({}, { save: slow.save })
    const problem = () => wrapper.find('.tools [role="alert"]').exists()
    await drag([0, 0], [50, 50])
    await press('s', save)
    await settle()
    await view.navigate({ type: 'page', kind: 'archive' })
    await settle()
    await slow.finish({ reason: 'no-space' })
    expect(problem()).toBe(false)
    await view.navigate({ type: 'grid' })
    await settle()
    expect(problem()).toBe(true)
  })

  it('eine späte Antwort landet nicht auf einem neuen leeren Whiteboard', async () => {
    const slow = slowSaves()
    const { store, drag, press, wrapper, word } = await withFiles({}, { save: slow.save })
    store.openBlank()
    await flushPromises()
    await drag([0, 0], [50, 50])
    await press('s', save)
    await wrapper.get('dialog form').trigger('submit')
    await wrapper.get('dialog button.close').trigger('click')
    store.openBlank()
    await drag([0, 0], [90, 90])
    await slow.finish(entry('Alt'))
    expect(wrapper.find('.tools .name').exists()).toBe(false)
    expect(word()).toBe('Nicht gespeichert')
  })
})
