import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { useWhiteboardStore } from '@src/renderer/src/stores/whiteboard'
import type { WhiteboardSave } from '@src/shared/whiteboard/saved'
import { board, entry, page, withFiles } from './WhiteboardHost.testutil'

enableAutoUnmount(afterEach)
afterEach(() => document.body.replaceChildren())

describe('Whiteboard öffnen (app-whiteboards/06)', () => {
  const files = () => ({
    seite: { file: entry('Archiv', { page: page('archive') }), board: board('s1', 's2') },
    leer: { file: entry('Skizze'), board: board('s3') },
    weg: {
      file: entry('Altes Board', {
        page: {
          title: 'Board',
          view: { kind: 'kept', view: { kind: 'page', page: { kind: 'board', feature: 'gibt-es-nicht' } } }
        }
      }),
      board: board('s4')
    }
  })

  it('listet alle mit ihrer Art und sucht im Namen, auch unter 40 Dateien', async () => {
    const many = Object.fromEntries(
      Array.from({ length: 40 }, (_, at) => [`n${at}`, { file: entry(`Notiz ${at}`), board: board() }])
    )
    const { wrapper, button } = await withFiles({ ...files(), ...many })
    await button('Whiteboard öffnen').trigger('click')
    await flushPromises()
    const rows = () => wrapper.findAll('dialog .file').map((row) => row.text())
    expect(rows()).toHaveLength(43)
    expect(rows().filter((row) => row.includes('Seite'))).toHaveLength(2)
    await wrapper.get('dialog input[type="search"]').setValue('notiz 39')
    expect(rows()).toHaveLength(1)
    await wrapper.get('dialog input[type="search"]').setValue('fehlt')
    expect(wrapper.get('dialog').text()).toContain('Keine Whiteboards')
  })

  it('gleiche Namen unterscheidet der Ordner; am Speicherort steht keiner', async () => {
    const at = (folder: string, path: string) => ({ file: entry('Plan', { folder, path }), board: board() })
    const { wrapper, button } = await withFiles({
      oben: at('', 'Plan.canvas'),
      hier: { file: entry('Plan'), board: board() },
      docs: at('docs/alt', 'docs/alt/Plan.canvas')
    })
    await button('Whiteboard öffnen').trigger('click')
    await flushPromises()
    const folders = wrapper.findAll('dialog .file').map((row) => row.findAll('.folder').map((one) => one.text()))
    expect(folders).toEqual([['docs/alt'], ['Nordlicht'], []])
  })

  it('das einer Seite aus einem anderen Ordner bleibt beim Speichern in seiner Datei', async () => {
    const path = 'docs/Sessions.canvas'
    const { pick, drag, press, saves, answers, name, view } = await withFiles({
      a: { file: entry('Sessions', { page: page('grid'), folder: 'docs', path }), board: board('s1') }
    })
    await pick('Sessions')
    await view.navigate({ type: 'page', kind: 'archive' })
    await view.navigate({ type: 'grid' })
    await flushPromises()
    useWhiteboardStore().tool = 'pen'
    await drag([0, 0], [50, 50])
    answers.push(entry('Sessions', { path, version: 'v2' }))
    await press('s', { ctrlKey: true })
    await flushPromises()
    expect(saves.map(({ target }) => target)).toMatchObject([{ kind: 'file', path, version: 'v1' }])
    expect(name()).toBe('Sessions')
  })

  it('das einer Seite öffnet sich auf ihr, mit dem Laserpointer', async () => {
    const { pick, view, store, strokes } = await withFiles(files())
    await pick('Archiv')
    expect(view.view.kind).toBe('archive')
    expect([store.blank, store.tool, strokes().length]).toEqual([false, 'laser', 2])
  })

  it('ein leeres und eines, dessen Seite es nicht mehr gibt, öffnen auf der leeren Fläche, mit ihrer Datei', async () => {
    for (const [file, count] of [
      ['Skizze', 1],
      ['Altes Board', 1]
    ] as const) {
      const { pick, view, store, strokes, name, word, wrapper } = await withFiles(files())
      await pick(file)
      expect(view.view.kind).toBe('grid')
      expect([store.blank, strokes().length, name(), word()]).toEqual([true, count, file, 'Gespeichert'])
      wrapper.unmount()
    }
  })

  it('nennt, wie viele Karten nur der Editor zeigt, auch nach dem Speichern und auf einer Seite', async () => {
    const { pick, drag, press, wrapper, answers } = await withFiles({
      viele: { file: entry('Skizze'), board: board('s1'), cards: 5 },
      eine: { file: entry('Archiv', { page: page('archive') }), board: board('s2'), cards: 1 },
      keine: { file: entry('Leer'), board: board('s3') }
    })
    const cards = () => wrapper.findAll('.tools .cards').map((one) => one.text())
    await pick('Skizze')
    expect(cards()).toEqual(['5 Karten'])
    await drag([0, 0], [50, 50])
    answers.push(entry('Skizze', { version: 'v2' }))
    await press('s', { ctrlKey: true })
    await flushPromises()
    expect(cards()).toEqual(['5 Karten'])
    await pick('Leer')
    expect(cards()).toEqual([])
    await pick('Archiv')
    expect(cards()).toEqual(['1 Karte'])
  })

  it('fragt vorher, wenn auf der leeren Fläche Ungespeichertes steht; „Abbrechen“ behält es', async () => {
    const { pick, store, drag, answer, strokes, editing } = await withFiles(files())
    store.openBlank()
    await flushPromises()
    await drag([0, 0], [50, 50])
    await drag([0, 0], [70, 70])
    await pick('Skizze')
    expect(editing.asking).toBeDefined()
    await answer('cancel')
    expect([store.blank, strokes().length]).toEqual([true, 2])
    await pick('Skizze')
    await answer('discard')
    expect(strokes()).toHaveLength(1)
  })

  it('die gerade bearbeitete Datei: „Speichern“ schreibt zuerst, danach steht der neue Stand da', async () => {
    const { pick, store, drag, answer, strokes, disk, word } = await withFiles(files(), {
      save: ({ board: saved }: WhiteboardSave) => {
        const file = entry('Skizze', { version: 'v2' })
        disk.set('leer', { file, board: saved })
        return Promise.resolve(file)
      }
    })
    await pick('Skizze')
    await drag([0, 0], [50, 50])
    await pick('Skizze')
    await answer('save')
    expect([store.blank, strokes().length, word()]).toEqual([true, 2, 'Gespeichert'])
  })

  it('eine zweite Datei derselben Seite: Ungespeichertes entscheidet der Nutzer', async () => {
    const { pick, drag, answer, editing, strokes, name, saves, answers } = await withFiles({
      eins: { file: entry('Sessions', { page: page('grid') }), board: board('s1') },
      zwei: { file: entry('Zweites', { page: page('grid') }), board: board('s2', 's3', 's4') }
    })
    await drag([0, 0], [50, 50])
    await pick('Zweites')
    expect(editing.asking).toBeDefined()
    await answer('cancel')
    expect([strokes().length, name()]).toEqual([2, 'Sessions'])
    answers.push(entry('Sessions', { version: 'v2' }))
    await pick('Zweites')
    await answer('save')
    expect(saves[0]!.target).toMatchObject({ kind: 'file', path: 'Whiteboards/Sessions.canvas' })
    expect([strokes().length, name()]).toEqual([3, 'Zweites'])
  })

  it('ein Whiteboard, das sich nicht lesen lässt, steht mit seinem Grund in der Liste, eine fremde Canvas nicht', async () => {
    const { wrapper, button, unreadable } = await withFiles(files())
    unreadable.push(
      { path: entry('Groß').path, name: 'Groß', reason: 'too-large' },
      { path: entry('Fremd').path, name: 'Fremd', reason: 'not-a-whiteboard' }
    )
    await button('Whiteboard öffnen').trigger('click')
    await flushPromises()
    const rows = wrapper.findAll('dialog li').map((row) => row.text())
    expect(rows).toHaveLength(4)
    expect(wrapper.get('dialog .unreadable').text()).toContain('Groß')
  })

  it.each([true, undefined])('steht „Liste gekürzt“ da, wenn die Suche nicht alles fand (%s)', async (truncated) => {
    const listed = { files: [entry('Plan')], unreadable: [], ...(truncated && { truncated }) }
    const { wrapper, button } = await withFiles(files(), { listProject: () => Promise.resolve(listed) })
    await button('Whiteboard öffnen').trigger('click')
    await flushPromises()
    expect(wrapper.get('dialog').text().includes('Liste gekürzt')).toBe(truncated === true)
  })

  it('zeigt höchstens 1.000 Zeilen; die Suche findet auch die übrigen', async () => {
    const many = Object.fromEntries(
      Array.from({ length: 1_005 }, (_, at) => {
        const name = `n${String(at).padStart(4, '0')}`
        return [name, { file: entry(name), board: board() }]
      })
    )
    const { wrapper, button } = await withFiles(many)
    await button('Whiteboard öffnen').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('dialog .file')).toHaveLength(1_000)
    await wrapper.get('dialog input[type="search"]').setValue('n1004')
    expect(wrapper.findAll('dialog .file')).toHaveLength(1)
  })
})
