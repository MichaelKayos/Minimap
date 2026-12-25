/** Der Stand einer Datei (cli-aufrufe/56): einmal lesen, einmal melden, aus dem Inhalt der Datei schreiben. */
import { describe, expect, it, vi } from 'vitest'
import type { StoredFile } from '@src/main/ports/call-files'
import { createStoredState, storedPart } from '@src/main/stored-file'

type State = { words: string[] }

function setup(first: ReturnType<StoredFile['read']>) {
  let stored = first
  const file = {
    read: vi.fn(() => stored),
    update: vi.fn<StoredFile['update']>((change) => {
      stored = { ok: true, value: change(undefined) }
      return { ok: true }
    })
  }
  const log = { info: vi.fn(), warn: vi.fn() }
  const state = createStoredState<State>({
    name: 'prompts',
    file,
    log,
    parse: (content) => ({
      value: { words: Object.keys((content ?? {}) as object) },
      invalid: content && 'x' in (content as object) ? [{ id: 'x', reason: 'shape' }] : []
    })
  })
  return { file, log, state, put: (next: typeof first) => (stored = next) }
}

describe('Lesen', () => {
  it('eine nicht lesbare Datei steht einmal im Protokoll und wird jedes Mal neu gelesen', () => {
    const { file, log, state, put } = setup({ ok: false, reason: 'io' })
    expect([state.read(), state.read()]).toEqual([undefined, undefined])
    expect(file.read).toHaveBeenCalledTimes(2)
    expect(log.warn.mock.calls).toEqual([['prompts.read', { reason: 'io' }]])
    put({ ok: true, value: { a: 1 } })
    expect([state.read(), state.read()]).toEqual([{ words: ['a'] }, { words: ['a'] }])
    expect(file.read).toHaveBeenCalledTimes(3)
  })

  it('derselbe ungültige Teil steht auch nach dem nächsten Schreiben nur einmal da', () => {
    const { log, state } = setup({ ok: true, value: { x: 1 } })
    state.read()
    expect(state.write(() => ({ x: 1, b: 2 }))).toEqual({ saved: true })
    expect(state.read()).toEqual({ words: ['x', 'b'] })
    expect(log.info.mock.calls).toEqual([['prompts.invalid', { id: 'x', reason: 'shape' }]])
  })
})

describe('Schreiben', () => {
  it.each(['io', 'unsupported-version'] as const)('%s: unsaved im Protokoll, der gemerkte Stand bleibt', (reason) => {
    const { file, log, state } = setup({ ok: true, value: { a: 1 } })
    state.read()
    file.update.mockReturnValue({ ok: false, reason })
    expect(state.write(() => ({ b: 1 }))).toEqual({ reason: 'unsaved' })
    expect(log.warn.mock.calls).toEqual([['prompts.write', { reason: 'unsaved' }]])
    expect(state.read()).toEqual({ words: ['a'] })
    expect(file.read).toHaveBeenCalledTimes(1)
  })
})

describe('storedPart', () => {
  const part = (state: ReturnType<typeof setup>['state'], migrate: (words: string[]) => string[]) =>
    storedPart(state, { select: ({ words }) => words, migrate, fallback: ['vorgabe'] })

  it('zieht je Lesen einmal um, auch wenn der Umzug nicht gespeichert wird', () => {
    const { file, log, state } = setup({ ok: true, value: { a: 1 } })
    file.update.mockReturnValue({ ok: false, reason: 'io' })
    const migrate = vi.fn((words: string[]) => (state.write(() => ({})), [...words, 'alt']))
    const words = part(state, migrate)
    expect([words(), words()]).toEqual([
      ['a', 'alt'],
      ['a', 'alt']
    ])
    expect(migrate).toHaveBeenCalledTimes(1)
    expect(log.warn).toHaveBeenCalledTimes(1)
  })

  it('wirft der Umzug, gilt der gelesene Teil', () => {
    const { state } = setup({ ok: true, value: { a: 1 } })
    const words = part(state, () => {
      throw new Error('alter Schlüssel')
    })
    expect(words()).toEqual(['a'])
  })

  it('ohne lesbare Datei gilt die Vorgabe, und nichts zieht um', () => {
    const { state } = setup({ ok: false, reason: 'io' })
    const migrate = vi.fn((words: string[]) => words)
    expect(part(state, migrate)()).toEqual(['vorgabe'])
    expect(migrate).not.toHaveBeenCalled()
  })
})
