import { afterEach, describe, expect, it, vi } from 'vitest'
import { cancelableTimer } from '@src/renderer/src/util/timer'

afterEach(() => vi.useRealTimers())

describe('cancelableTimer (infrastructure/27)', () => {
  it('läuft nach der Zeit und lässt sich vorher abbrechen', () => {
    vi.useFakeTimers()
    const fired = vi.fn()
    cancelableTimer(fired, 100)
    const cancel = cancelableTimer(fired, 100)
    cancel()
    vi.advanceTimersByTime(100)
    expect(fired).toHaveBeenCalledOnce()
  })
})
