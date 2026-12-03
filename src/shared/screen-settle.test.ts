import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { settleDetector } from './screen-settle'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Das Bild steht', () => {
  it('nach 150 ms ohne neue Ausgabe', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    screen.receive('Attaching…')
    vi.advanceTimersByTime(100)
    screen.receive('\u001b[2J')
    vi.advanceTimersByTime(149)
    expect(settled).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('nach dem Ende einer synchronisierten Ausgabe und 50 ms Ruhe', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    screen.receive('\u001b[?2026hBild')
    // Die Folge kann über zwei Stücke verteilt ankommen.
    screen.receive('\u001b[?20')
    screen.receive('26l')
    vi.advanceTimersByTime(49)
    expect(settled).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('spätestens 2 s nach dem ersten Stück, auch wenn weiter Ausgabe kommt', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    for (let elapsed = 0; elapsed < 1_900; elapsed += 100) {
      screen.receive('x')
      vi.advanceTimersByTime(100)
    }
    expect(settled).not.toHaveBeenCalled()
    screen.receive('x')
    vi.advanceTimersByTime(100)
    expect(settled).toHaveBeenCalledOnce()
    screen.receive('x')
    vi.advanceTimersByTime(2_000)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('wartet ohne Ausgabe und meldet nach dispose nichts mehr', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    vi.advanceTimersByTime(5_000)
    expect(settled).not.toHaveBeenCalled()
    screen.receive('x')
    screen.dispose()
    vi.advanceTimersByTime(5_000)
    expect(settled).not.toHaveBeenCalled()
  })
})
