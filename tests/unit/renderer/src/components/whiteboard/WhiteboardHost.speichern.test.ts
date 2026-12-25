import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { INKS } from '@src/shared/whiteboard/board'
import { mountInFolder } from './WhiteboardSurface.testutil'

enableAutoUnmount(afterEach)
afterEach(() => document.body.replaceChildren())

const file = (version = 'v1') => ({ path: 'Whiteboards/Skizze.canvas', name: 'Skizze', version })

/** Die leere Fläche mit einem Strich. */
async function drawn() {
  const board = await mountInFolder()
  board.store.openBlank()
  await flushPromises()
  await board.drag([0, 0], [50, 50])
  const dialog = () => board.wrapper.find('dialog.whiteboard-save')
  const name = async (value: string) => {
    await dialog().get('input').setValue(value)
    await dialog().get('form').trigger('submit')
    await flushPromises()
  }
  const problem = () => board.wrapper.find('.tools [role="alert"]')
  const word = () => board.wrapper.find('.tools .word').text()
  return { ...board, dialog, name, problem, word }
}

/** Dieselbe, schon in „Skizze“ gespeichert und danach weitergezeichnet. */
async function changedAfterSave() {
  const board = await drawn()
  board.answers.push(file())
  await board.press('s', { ctrlKey: true })
  await flushPromises()
  await board.name('Skizze')
  await board.drag([0, 0], [90, 90])
  board.answers.length = 0
  return board
}

describe('Leeres Whiteboard speichern (app-whiteboards/05)', () => {
  it('ist deckend, beginnt mit dem weißen Stift und sperrt die App auch mit dem Laserpointer', async () => {
    const { store, wrapper, strokes, drag, button } = await drawn()
    expect(wrapper.get('section').classes()).toContain('blank')
    expect(wrapper.get('section').attributes('aria-label')).toBe('Whiteboard')
    expect(wrapper.get('.strokes path').attributes('stroke')).toBe(INKS.white)
    await button('Laserpointer').trigger('click')
    expect(store.blocking).toBe(true)
    await drag([0, 0], [70, 70])
    expect(strokes()).toHaveLength(1)
  })

  it('fragt beim ersten Mal nach dem Namen und schreibt danach in dieselbe Datei', async () => {
    const { dialog, name, saves, answers, saveButton, word, drag, press } = await drawn()
    answers.push(file(), file('v2'))
    expect(word()).toBe('Nicht gespeichert')
    await saveButton().trigger('click')
    expect(dialog().get('input').element.value).toMatch(/^Whiteboard \d{4}-\d\d-\d\d \d\d\.\d\d$/)
    await dialog().get('input').setValue('a/b')
    expect(dialog().get('button[type="submit"]').attributes()).toHaveProperty('disabled')
    await name('Skizze')
    expect(dialog().exists()).toBe(false)
    expect(word()).toBe('Gespeichert')
    await drag([0, 0], [90, 90])
    await press('s', { metaKey: true })
    await flushPromises()
    expect(dialog().exists()).toBe(false)
    expect(saves.map(({ target }) => target)).toEqual([
      { kind: 'new', name: 'Skizze' },
      { kind: 'file', path: 'Whiteboards/Skizze.canvas', version: 'v1' }
    ])
    expect(saves[1]!.board.strokes).toHaveLength(2)
    expect(saveButton().attributes()).toHaveProperty('disabled')
  })

  it('ein vorhandener Name: Der Dialog bleibt und sagt es', async () => {
    const { dialog, name, answers, press, strokes } = await drawn()
    answers.push({ reason: 'exists' }, file())
    await press('s', { ctrlKey: true })
    await name('Skizze')
    expect(dialog().get('[role="alert"]').text()).toBe('Diesen Namen gibt es schon.')
    expect(strokes()).toHaveLength(1)
    await name('Skizze 2')
    expect(dialog().exists()).toBe(false)
  })

  it('scheitert das Schreiben, bleibt die Zeichnung, und der Grund steht da', async () => {
    const { answers, press, problem, strokes, word } = await changedAfterSave()
    answers.push({ reason: 'no-space' }, new Error('weg'))
    await press('s', { ctrlKey: true })
    await flushPromises()
    expect(problem().text()).toBe('Es ist kein Speicherplatz mehr frei.')
    await press('s', { ctrlKey: true })
    await flushPromises()
    expect(problem().text()).toBe('Das ging nicht.')
    expect([strokes().length, word()]).toEqual([2, 'Nicht gespeichert'])
  })

  it('außen geändert ohne Konflikt: keine Frage, danach steht der gemeinsame Stand da, und nichts geht verloren', async () => {
    const { answers, editing, press, saves, strokes, word, drag } = await changedAfterSave()
    const [first] = saves
    const foreign = { ...first!.board.strokes[0]!, id: 'fremd' }
    const mine = () => saves.at(-1)!.board
    answers.push({ reason: 'changed' }, file('v9'))
    const both = { strokes: [...first!.board.strokes, foreign], notes: [] }
    answers[1] = { ...file('v9'), merged: { board: both, cards: 2 } }
    await press('s', { ctrlKey: true })
    await flushPromises()
    expect(editing.asking).toBeUndefined()
    expect(saves.at(-1)!.target).toEqual({
      kind: 'file',
      path: 'Whiteboards/Skizze.canvas',
      version: 'v1',
      base: first!.board
    })
    expect([strokes().length, word()]).toEqual([2, 'Gespeichert'])
    // „Rückgängig“ führt nicht hinter den gemeinsamen Stand zurück.
    await press('z', { ctrlKey: true })
    expect(strokes()).toHaveLength(2)
    await drag([0, 0], [70, 70])
    answers.push(file('v10'))
    answers.splice(0, answers.length - 1)
    await press('s', { ctrlKey: true })
    await flushPromises()
    expect(mine().strokes.map(({ id }) => id)).toContain('fremd')
    expect(saves.at(-1)!.target).toMatchObject({ version: 'v9' })
  })

  it('wer während des Zusammenführens weiterzeichnet, behält beides und bleibt ungespeichert', async () => {
    const { answers, press, saves, strokes, word, drag } = await changedAfterSave()
    let finish = (_: unknown): void => undefined
    answers.push({ reason: 'changed' }, new Promise((resolve) => (finish = resolve)))
    await press('s', { ctrlKey: true })
    await flushPromises()
    await drag([0, 0], [30, 30])
    const { board } = saves.at(-1)!
    const foreign = { ...board.strokes[0]!, id: 'fremd' }
    finish({ ...file('v9'), merged: { board: { ...board, strokes: [...board.strokes, foreign] } } })
    await flushPromises()
    expect([strokes().length, word()]).toEqual([4, 'Nicht gespeichert'])
  })

  it('Konflikt am selben Eintrag: erst die Rückfrage, „Abbrechen“ behält alles, „Überschreiben“ schreibt', async () => {
    const { answers, answer, editing, press, problem, saves, word } = await changedAfterSave()
    answers.push({ reason: 'changed' })
    await press('s', { ctrlKey: true })
    await flushPromises()
    expect(editing.asking?.message).toContain('Skizze')
    await answer('cancel')
    expect([saves.length, problem().text(), word()]).toEqual([
      3,
      'Die Datei wurde inzwischen geändert.',
      'Nicht gespeichert'
    ])
    await press('s', { ctrlKey: true })
    await flushPromises()
    answers.push(file('v9'))
    answers.shift()
    await answer('overwrite')
    expect(saves.at(-1)!.target).toEqual({
      kind: 'file',
      path: 'Whiteboards/Skizze.canvas',
      version: null,
      base: saves[0]!.board
    })
    expect(word()).toBe('Gespeichert')
  })

  it('Strg+S beim Schreiben einer Notiz speichert ihren Text mit', async () => {
    const { answers, press, surface, wrapper, saves } = await changedAfterSave()
    answers.push(file('v2'))
    await surface.trigger('dblclick', { clientX: 5, clientY: 5 })
    await flushPromises()
    await wrapper.get('textarea').setValue('Idee')
    await press('s', { ctrlKey: true })
    await flushPromises()
    expect(saves.at(-1)!.board.notes.map(({ text }) => text)).toEqual(['Idee'])
  })
})

describe('Leeres Whiteboard schließen (app-whiteboards/05)', () => {
  it('leer schließt es ohne Frage', async () => {
    const { store, editing, press } = await mountInFolder()
    store.openBlank()
    await flushPromises()
    await press('Escape')
    await flushPromises()
    expect([store.shown, editing.asking]).toEqual([false, undefined])
  })

  it('gespeichert schließt es ohne Frage; der Stand steht als Meldung da, der Fokus in der Fläche', async () => {
    const { store, editing, press, name, answers, wrapper, surface, saveButton } = await drawn()
    answers.push(file())
    const word = wrapper.get('.tools [role="status"]')
    ;(saveButton().element as HTMLElement).focus()
    await saveButton().trigger('click')
    expect(wrapper.find('.whiteboard-save button.close').attributes('aria-label')).toBe('Dialog schließen')
    await name('Skizze')
    expect(word.text()).toBe('Gespeichert')
    expect(document.activeElement).toBe(surface.element)
    await press('Escape')
    await flushPromises()
    expect([store.shown, editing.asking]).toEqual([false, undefined])
  })

  it('mit Ungespeichertem fragt es; „Abbrechen“ behält alles, „Verwerfen“ schließt', async () => {
    const { store, editing, answer, button, strokes, saves } = await drawn()
    await button('Whiteboard schließen').trigger('click')
    await flushPromises()
    expect(editing.asking?.choices.map(({ label }) => label)).toEqual(['Speichern', 'Verwerfen', 'Abbrechen'])
    await answer('cancel')
    expect([store.shown, strokes().length]).toEqual([true, 1])
    await button('Whiteboard schließen').trigger('click')
    await flushPromises()
    await answer('discard')
    expect([store.shown, saves.length]).toEqual([false, 0])
  })

  it('„Speichern“ schließt erst, wenn es in der Datei steht', async () => {
    const { store, answer, answers, press, dialog, name } = await drawn()
    answers.push({ reason: 'exists' }, file())
    await press('Escape')
    await flushPromises()
    await answer('save')
    await name('Skizze')
    expect([store.shown, dialog().exists()]).toEqual([true, true])
    await name('Skizze 2')
    expect(store.shown).toBe(false)
  })

  it('auch das Fenster fragt; ein abgebrochener Name hält es offen, Weiterzeichnen widerruft die Zustimmung', async () => {
    const { answer, dialog, drag, leaveWindow } = await drawn()
    const first = leaveWindow()
    await flushPromises()
    await answer('save')
    await dialog().get('button.close').trigger('click')
    await flushPromises()
    expect(first()).toEqual([false])
    const second = leaveWindow()
    await flushPromises()
    await answer('discard')
    expect(second()).toEqual([true])
    await drag([0, 0], [20, 20])
    await flushPromises()
    expect(second()).toEqual([true, false])
  })

  it('eine Zeichnung über der App fragt nicht', async () => {
    const { editing, drag, store, press, leaveWindow } = await mountInFolder()
    await drag([0, 0], [50, 50])
    const answers = leaveWindow()
    await flushPromises()
    expect(answers()).toEqual([true])
    await press('Escape')
    await flushPromises()
    expect([store.shown, editing.asking]).toEqual([false, undefined])
  })
})
