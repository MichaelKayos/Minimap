import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { board, entry, page, withFiles } from './WhiteboardHost.testutil'

enableAutoUnmount(afterEach)
afterEach(() => document.body.replaceChildren())

describe('Whiteboard einer Seite (app-whiteboards/06)', () => {
  it('erscheint beim Einschalten von selbst; „Rückgängig“ nimmt nichts aus der Datei zurück', async () => {
    const { strokes, name, word, button } = await withFiles({
      a: { file: entry('Sessions', { page: page('grid') }), board: board('s1', 's2') }
    })
    expect([strokes().length, name(), word()]).toEqual([2, 'Sessions', 'Gespeichert'])
    expect(button('Rückgängig').attributes()).toHaveProperty('disabled')
  })

  it('speichert ohne Dialog unter dem Namen der Seite; die Datei nennt den Weg zu ihr', async () => {
    const { drag, press, saves, answers, wrapper, word } = await withFiles({})
    answers.push(entry('Sessions'))
    await drag([0, 0], [50, 50])
    await press('s', { ctrlKey: true })
    await flushPromises()
    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(saves[0]!.target).toMatchObject({ kind: 'page', page: { view: page('grid').view } })
    expect(word()).toBe('Gespeichert')
  })

  it('was vor dem Laden gezeichnet wurde, kommt zur Datei dazu, ohne sie zu ersetzen', async () => {
    const { drag, strokes, view, settle, disk, word, saves, answers, press } = await withFiles({})
    await drag([0, 0], [50, 50])
    disk.set('a', { file: entry('Sessions', { page: page('grid') }), board: board('s1') })
    answers.push(entry('Sessions', { version: 'v2' }))
    await press('s', { ctrlKey: true })
    await settle()
    expect(strokes()).toHaveLength(2)
    expect(saves[0]!.target).toMatchObject({ kind: 'file', version: 'v1' })
    expect(word()).toBe('Gespeichert')
    await view.navigate({ type: 'page', kind: 'archive' })
    expect(strokes()).toHaveLength(0)
  })

  it('außen geändert: Unverändertes lädt neu, Ungespeichertes bleibt', async () => {
    const { strokes, view, settle, disk, drag } = await withFiles({
      a: { file: entry('Sessions', { page: page('grid') }), board: board('s1') }
    })
    const away = async () => {
      await view.navigate({ type: 'page', kind: 'archive' })
      await settle()
      await view.navigate({ type: 'grid' })
      await settle()
    }
    disk.set('a', { file: entry('Sessions', { page: page('grid'), version: 'v2' }), board: board('s1', 's2', 's3') })
    await away()
    expect(strokes()).toHaveLength(3)
    await drag([0, 0], [50, 50])
    disk.set('a', { file: entry('Sessions', { page: page('grid'), version: 'v3' }), board: board() })
    await away()
    expect(strokes()).toHaveLength(4)
  })

  it('gelöschte Datei: Die Zeichnung bleibt und wird beim Speichern eine neue', async () => {
    const { strokes, view, settle, disk, word, press, saves, answers } = await withFiles({
      a: { file: entry('Sessions', { page: page('grid') }), board: board('s1') }
    })
    disk.clear()
    await view.navigate({ type: 'page', kind: 'archive' })
    await settle()
    await view.navigate({ type: 'grid' })
    await settle()
    expect([strokes().length, word()]).toEqual([1, 'Nicht gespeichert'])
    answers.push(entry('Sessions'))
    await press('s', { ctrlKey: true })
    await settle()
    expect(saves[0]!.target.kind).toBe('page')
  })
})
