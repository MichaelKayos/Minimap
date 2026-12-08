import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUTO_SAVE_DELAY_MS, createAutoSaver } from '../../../../../src/renderer/src/preview/auto-saver'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function setup(options: { enabled?: boolean; ready?: boolean } = {}) {
  const state = { enabled: options.enabled ?? true, ready: options.ready ?? true }
  const save = vi.fn(async () => true)
  const saver = createAutoSaver({
    enabled: () => state.enabled,
    ready: () => state.ready,
    save
  })
  return { saver, save, state }
}

describe('createAutoSaver', () => {
  it('speichert eine Sekunde nach der letzten Eingabe', () => {
    const { saver, save } = setup()
    saver.touch()
    vi.advanceTimersByTime(AUTO_SAVE_DELAY_MS - 1)
    expect(save).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(save).toHaveBeenCalledOnce()
  })

  it('speichert nicht, solange man tippt', () => {
    const { saver, save } = setup()
    for (let key = 0; key < 10; key++) {
      saver.touch()
      vi.advanceTimersByTime(AUTO_SAVE_DELAY_MS - 100)
    }
    expect(save).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)
    expect(save).toHaveBeenCalledOnce()
  })

  it('speichert nicht, wenn der Schalter aus ist', () => {
    const { saver, save } = setup({ enabled: false })
    saver.touch()
    vi.advanceTimersByTime(AUTO_SAVE_DELAY_MS * 2)
    expect(save).not.toHaveBeenCalled()
  })

  it('speichert nicht, wenn der Schalter vor Ablauf ausgeschaltet wird', () => {
    const { saver, save, state } = setup()
    saver.touch()
    state.enabled = false
    vi.advanceTimersByTime(AUTO_SAVE_DELAY_MS)
    expect(save).not.toHaveBeenCalled()
  })

  it('speichert nicht über eine Änderung von außen, bis wieder gewählt wurde', () => {
    const { saver, save, state } = setup({ ready: false })
    saver.touch()
    vi.advanceTimersByTime(AUTO_SAVE_DELAY_MS * 3)
    expect(save).not.toHaveBeenCalled()
    // Der Nutzer hat gewählt.
    state.ready = true
    saver.touch()
    vi.advanceTimersByTime(AUTO_SAVE_DELAY_MS)
    expect(save).toHaveBeenCalledOnce()
  })

  it('bricht die Frist ab', () => {
    const { saver, save } = setup()
    saver.touch()
    saver.cancel()
    vi.advanceTimersByTime(AUTO_SAVE_DELAY_MS * 2)
    expect(save).not.toHaveBeenCalled()
  })
})
