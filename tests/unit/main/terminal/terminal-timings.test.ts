import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { collectTimings, type TimedOperation } from '../../../../src/shared/util/timing'
import { terminalTimings } from '../../../../src/main/terminal/terminal-timings'

let recorded: TimedOperation[]

beforeEach(() => {
  vi.useFakeTimers()
  recorded = []
  collectTimings((timing) => recorded.push(timing))
})

afterEach(() => {
  collectTimings(undefined)
  vi.useRealTimers()
})

const named = (operation: string): TimedOperation[] => recorded.filter((timing) => timing.operation === operation)

describe('Zeiten eines Terminals', () => {
  it('misst erste Ausgabe und ruhiges Bild ab dem Start, ohne Inhalte', () => {
    const timings = terminalTimings()
    vi.advanceTimersByTime(120)
    timings.output('geheimer Inhalt')
    vi.advanceTimersByTime(30)
    timings.output('mehr')
    vi.advanceTimersByTime(150)

    expect(named('terminal:first-output')).toEqual([
      { operation: 'terminal:first-output', startedAt: expect.any(Number), durationMs: 120, failed: false, bytes: 15 }
    ])
    expect(named('terminal:settled')).toEqual([
      { operation: 'terminal:settled', startedAt: expect.any(Number), durationMs: 300, failed: false, bytes: 19 }
    ])
    expect(JSON.stringify(recorded)).not.toContain('geheim')
  })

  it('misst ab dem Start der PTY, wenn ein Helfer sie erst noch startet', async () => {
    let started!: () => void
    const timings = terminalTimings(new Promise<void>((resolve) => (started = resolve)))
    vi.advanceTimersByTime(700)
    started()
    await vi.advanceTimersByTimeAsync(40)
    timings.output('x')

    expect(named('terminal:first-output').map(({ durationMs }) => durationMs)).toEqual([40])
  })

  it('zählt Größenänderungen je Sekunde', () => {
    const timings = terminalTimings()
    timings.resized()
    vi.advanceTimersByTime(400)
    timings.resized()
    timings.resized()
    vi.advanceTimersByTime(600)
    timings.resized()
    vi.advanceTimersByTime(1_000)

    expect(named('terminal:resize').map(({ count, durationMs }) => ({ count, durationMs }))).toEqual([
      { count: 3, durationMs: 1_000 },
      { count: 1, durationMs: 1_000 }
    ])
  })

  it('misst vom ersten kill bis zum Ende des Prozesses', () => {
    const timings = terminalTimings()
    timings.killing()
    vi.advanceTimersByTime(80)
    timings.killing()
    vi.advanceTimersByTime(20)
    timings.exited()

    expect(named('terminal:kill').map(({ durationMs }) => durationMs)).toEqual([100])
  })

  it('schreibt die Zählung beim Ende noch weg und danach nichts mehr', () => {
    const timings = terminalTimings()
    timings.resized()
    vi.advanceTimersByTime(300)
    timings.exited()
    timings.output('spät')
    vi.advanceTimersByTime(5_000)

    expect(named('terminal:resize').map(({ count, durationMs }) => ({ count, durationMs }))).toEqual([
      { count: 1, durationMs: 300 }
    ])
    expect(named('terminal:first-output')).toEqual([])
  })

  it('tut ohne laufende Aufzeichnung nichts', () => {
    collectTimings(undefined)
    const timings = terminalTimings()
    timings.output('x')
    timings.resized()
    vi.advanceTimersByTime(5_000)
    expect(vi.getTimerCount()).toBe(0)
  })
})
