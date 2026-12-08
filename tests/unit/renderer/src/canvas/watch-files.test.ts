import { describe, expect, it, vi } from 'vitest'
import { createWatchReporter } from '../../../../../src/renderer/src/canvas/watch-files'

describe('createWatchReporter', () => {
  it('meldet die erste Menge und danach nur Änderungen', () => {
    const send = vi.fn()
    const reporter = createWatchReporter(send)
    reporter.report(['a', 'b'])
    reporter.report(['a', 'b'])
    reporter.report(['a'])
    expect(send.mock.calls).toEqual([[['a', 'b']], [['a']]])
  })
  it('meldet mit `force` auch dieselbe Menge noch einmal', () => {
    const send = vi.fn()
    const reporter = createWatchReporter(send)
    reporter.report(['a'])
    reporter.report(['a'], true)
    expect(send).toHaveBeenCalledTimes(2)
  })
  it('meldet auch die leere Menge, wenn sie neu ist, aber nur einmal', () => {
    const send = vi.fn()
    const reporter = createWatchReporter(send)
    reporter.report([])
    reporter.report([])
    expect(send).toHaveBeenCalledExactlyOnceWith([])
  })
  it('unterscheidet Reihenfolgen', () => {
    const send = vi.fn()
    const reporter = createWatchReporter(send)
    reporter.report(['a', 'b'])
    reporter.report(['b', 'a'])
    expect(send).toHaveBeenCalledTimes(2)
  })
})
