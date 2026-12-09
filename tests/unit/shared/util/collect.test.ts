import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { collect } from '../../../../src/shared/util/collect'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('collect', () => {
  it('ruft nach der Sammelzeit ab der ersten Meldung einmal, auch wenn weitere kommen', () => {
    const run = vi.fn()
    const changes = collect(100, run)
    changes.touch()
    vi.advanceTimersByTime(60)
    changes.touch()
    vi.advanceTimersByTime(40)
    expect(run).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(200)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('beginnt mit restart bei jeder Meldung neu', () => {
    const run = vi.fn()
    const changes = collect(100, run, { restart: true })
    changes.touch()
    vi.advanceTimersByTime(60)
    changes.touch()
    vi.advanceTimersByTime(99)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('berechnet eine Sammelzeit als Funktion je Meldung und verwirft mit cancel', () => {
    const run = vi.fn()
    let ms = 10
    const changes = collect(() => ms, run)
    changes.touch()
    vi.advanceTimersByTime(10)
    expect(run).toHaveBeenCalledTimes(1)
    ms = 50
    changes.touch()
    changes.cancel()
    vi.advanceTimersByTime(100)
    expect(run).toHaveBeenCalledTimes(1)
  })
})
