import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import {
  SAVE_DELAY_MS,
  useSaveSoon,
  type LeaveReport,
  type SaveSoon
} from '@src/renderer/src/composables/use-save-soon'
import { reportError } from '@src/renderer/src/errors/report-error'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.mocked(reportError).mockClear()
})
afterEach(() => vi.useRealTimers())

/** Ein Abschnitt, der nur speichert. */
function section(write: (leaving: boolean) => unknown, leave?: LeaveReport) {
  let saver: SaveSoon | undefined
  const Probe = defineComponent({
    setup() {
      saver = useSaveSoon(write, leave)
      return () => h('div')
    }
  })
  const wrapper = mount(Probe)
  return { wrapper, saver: saver! }
}

describe('useSaveSoon: sofort speichern mit einer Frist (app-rahmen/84, Entscheidung 4)', () => {
  it('schreibt einmal nach der Frist seit der letzten Eingabe', () => {
    const write = vi.fn()
    const { saver } = section(write)
    saver.soon()
    vi.advanceTimersByTime(SAVE_DELAY_MS - 1)
    saver.soon()
    vi.advanceTimersByTime(SAVE_DELAY_MS - 1)
    expect(write).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(write).toHaveBeenCalledOnce()
  })

  it('eine Frist für alle Abschnitte: 300 ms', () => {
    expect(SAVE_DELAY_MS).toBe(300)
  })

  it('beim Aushängen schreibt eine wartende Änderung sofort, ohne sie später ein zweites Mal zu schreiben', () => {
    const write = vi.fn()
    const { wrapper, saver } = section(write)
    saver.soon()
    wrapper.unmount()
    expect(write).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(SAVE_DELAY_MS)
    expect(write).toHaveBeenCalledOnce()
  })

  it('ohne wartende Änderung schreibt das Aushängen nichts', () => {
    const write = vi.fn()
    section(write).wrapper.unmount()
    expect(write).not.toHaveBeenCalled()
  })

  it('flush schreibt sofort, cancel verwirft', () => {
    const write = vi.fn()
    const { wrapper, saver } = section(write)
    saver.soon()
    saver.flush()
    expect(write).toHaveBeenCalledOnce()
    saver.soon()
    saver.cancel()
    wrapper.unmount()
    vi.advanceTimersByTime(SAVE_DELAY_MS)
    expect(write).toHaveBeenCalledOnce()
  })
})

describe('useSaveSoon: ein Schreiben beim Verlassen meldet, was ungeschrieben bleibt (Review app-rahmen/90)', () => {
  function deferred() {
    let resolve: () => void = () => undefined
    const promise = new Promise<void>((done) => (resolve = done))
    return { promise, resolve }
  }

  it('beim Aushängen bekommt write „leaving“, nach der Frist nicht', () => {
    const write = vi.fn()
    const { wrapper, saver } = section(write)
    saver.soon()
    vi.advanceTimersByTime(SAVE_DELAY_MS)
    saver.soon()
    wrapper.unmount()
    expect(write.mock.calls).toEqual([[false], [true]])
  })

  it('mit „leave“ schreibt das Verlassen auch ohne wartende Änderung; ein Grund danach geht einmal ins Protokoll', async () => {
    const write = vi.fn(async () => undefined)
    const { wrapper } = section(write, { operation: 'Probe speichern', unwritten: () => 'conflict' })
    wrapper.unmount()
    await flushPromises()
    expect(write).toHaveBeenCalledExactlyOnceWith(true)
    expect(reportError).toHaveBeenCalledExactlyOnceWith('Probe speichern', 'conflict')
  })

  it('ist alles geschrieben, bleibt das Protokoll leer', async () => {
    const { wrapper } = section(async () => undefined, { operation: 'Probe speichern', unwritten: () => undefined })
    wrapper.unmount()
    await flushPromises()
    expect(reportError).not.toHaveBeenCalled()
  })

  it('ein Schreiben, das vor dem Verlassen begann und danach scheitert, meldet sich, wenn alle fertig sind', async () => {
    const first = deferred()
    const left: { reason?: string } = {}
    const write = vi.fn((leaving: boolean) => (leaving ? Promise.resolve() : first.promise))
    const { wrapper, saver } = section(write, { operation: 'Probe speichern', unwritten: () => left.reason })
    saver.soon()
    vi.advanceTimersByTime(SAVE_DELAY_MS)
    wrapper.unmount()
    await flushPromises()
    expect(reportError).not.toHaveBeenCalled()
    left.reason = 'Platte voll'
    first.resolve()
    await flushPromises()
    expect(reportError).toHaveBeenCalledExactlyOnceWith('Probe speichern', 'Platte voll')
  })

  it('während der Abschnitt zu sehen ist, meldet ein ungeschriebener Stand nichts: Das Zustandswort zeigt ihn', async () => {
    const { wrapper, saver } = section(async () => undefined, {
      operation: 'Probe speichern',
      unwritten: () => 'invalid'
    })
    saver.soon()
    vi.advanceTimersByTime(SAVE_DELAY_MS)
    await flushPromises()
    expect(reportError).not.toHaveBeenCalled()
    wrapper.unmount()
    await flushPromises()
    expect(reportError).toHaveBeenCalledOnce()
  })
})
