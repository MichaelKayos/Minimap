import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FilePreview, FileSaveResult } from '../../../../../src/shared/explorer'
import { AUTO_SAVE_DELAY_MS } from '../../../../../src/renderer/src/preview/auto-saver'
import { createEditorSession, failedSave } from '../../../../../src/renderer/src/composables/use-editor-session'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const text = (value: string, hash: string): FilePreview => ({ kind: 'text', text: value, truncated: false, hash })

function setup(autoSave = true) {
  const state = { autoSave }
  const save = vi.fn<(request: unknown) => Promise<FileSaveResult>>(async () => ({ ok: true, hash: 'h2' }))
  const session = createEditorSession({
    path: 'a.txt',
    name: 'a.txt',
    save,
    confirmOverwrite: async () => true,
    show: () => undefined,
    autoSave: () => state.autoSave
  })
  session.model.accept(text('alt', 'h1'))
  return { session, save, state }
}

describe('failedSave', () => {
  it('macht aus einem Fehler ein gescheitertes Speichern mit Grund', async () => {
    expect(failedSave(new Error('kaputt'))).toEqual({ ok: false, reason: 'failed', message: 'kaputt' })
    expect(failedSave('weg')).toEqual({ ok: false, reason: 'failed', message: 'weg' })
  })
})

describe('createEditorSession', () => {
  it('schreibt mit dem gelesenen Hash und ohne Überschreiben', async () => {
    const { session, save } = setup(false)
    session.input('alt neu')
    expect(session.model.dirty.value).toBe(true)
    await session.saveNow()
    expect(save).toHaveBeenCalledWith({ path: 'a.txt', text: 'alt neu', expectedHash: 'h1', overwrite: false })
    expect(session.model.dirty.value).toBe(false)
  })

  it('zeigt einen Aufruf, der selbst scheitert, als Meldung und behält die Änderungen', async () => {
    const { session, save } = setup(false)
    save.mockRejectedValue(new Error('Netz weg'))
    session.input('x')
    expect(await session.saveNow()).toBe(false)
    expect(session.model.failure.value).toBe('Netz weg')
    expect(session.model.dirty.value).toBe(true)
  })

  it('speichert nach der letzten Eingabe, nicht währenddessen', async () => {
    const { session, save } = setup()
    session.input('a')
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS - 1)
    session.input('ab')
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS - 1)
    expect(save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(save).toHaveBeenCalledOnce()
  })

  it('speichert nicht von selbst, wenn der Schalter aus ist', async () => {
    const { session, save } = setup(false)
    session.input('a')
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 3)
    expect(save).not.toHaveBeenCalled()
  })

  it('pausiert bei einer Änderung von außen, bis „Meine Fassung behalten“ gewählt ist', async () => {
    const { session, save } = setup()
    session.input('alt meine')
    session.model.accept(text('von außen', 'h9'))
    expect(session.model.notice.value).toBe('changed')
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
    expect(save).not.toHaveBeenCalled()

    session.keepMine()
    expect(session.model.notice.value).toBeUndefined()
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS)
    expect(save).toHaveBeenCalledWith({ path: 'a.txt', text: 'alt meine', expectedHash: 'h9', overwrite: false })
  })

  it('startet nach „Meine Fassung behalten“ nichts, wenn es keine Änderungen gibt', async () => {
    const { session, save } = setup()
    session.model.accept(text('alt', 'h1'))
    session.keepMine()
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
    expect(save).not.toHaveBeenCalled()
  })

  it('bricht beim Neuladen eine laufende Frist ab und nimmt die Datei', async () => {
    const { session, save } = setup()
    session.input('alt meine')
    session.model.accept(text('von außen', 'h9'))
    session.reloadFromDisk()
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
    expect(save).not.toHaveBeenCalled()
    expect(session.model.draft.value).toBe('von außen')
    expect(session.model.dirty.value).toBe(false)
  })

  it('speichert beim Einschalten auch bestehende Änderungen, beim Ausschalten nicht mehr', async () => {
    const { session, save, state } = setup(false)
    session.input('neu')
    state.autoSave = true
    session.autoSaveChanged(true)
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS)
    expect(save).toHaveBeenCalledOnce()

    session.input('neuer')
    session.autoSaveChanged(false)
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
    expect(save).toHaveBeenCalledOnce()
  })

  it('Cmd+S speichert sofort und lässt die Frist verfallen', async () => {
    const { session, save } = setup()
    session.input('neu')
    await session.saveNow()
    expect(save).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
    expect(save).toHaveBeenCalledOnce()
  })

  it('dispose lässt eine Frist verfallen', async () => {
    const { session, save } = setup()
    session.input('neu')
    session.dispose()
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
    expect(save).not.toHaveBeenCalled()
  })

  it('meldet dem Wächter Änderungen, Konflikt und Stand', async () => {
    const { session } = setup()
    expect(session.guard.isDirty()).toBe(false)
    expect(session.guard.snapshot()).toEqual({ draft: 'alt', base: { text: 'alt', hash: 'h1' } })
    session.input('neu')
    expect(session.guard.isDirty()).toBe(true)
    expect(session.guard.canAutoSave()).toBe(true)
    session.model.accept(text('fremd', 'h9'))
    expect(session.guard.canAutoSave()).toBe(false)
  })

  it('der Wächter speichert still und stoppt dabei die Frist', async () => {
    const { session, save } = setup()
    session.input('neu')
    await session.guard.autoSave()
    expect(save).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
    expect(save).toHaveBeenCalledOnce()
  })
})
