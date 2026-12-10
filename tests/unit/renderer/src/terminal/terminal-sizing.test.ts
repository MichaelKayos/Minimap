import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fitScheduler,
  resizeThrottle,
  terminalSizingFor
} from '../../../../../src/renderer/src/terminal/terminal-sizing'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const size = (cols: number, rows = 40) => ({ cols, rows })

describe('Bremse für neue Größen', () => {
  it('die erste sofort, die Folge gebündelt, die letzte kommt an', () => {
    const send = vi.fn()
    const throttle = resizeThrottle(send, 100, size(120))
    throttle.request(size(119))
    expect(send.mock.calls).toEqual([[size(119)]])
    for (let cols = 118; cols > 100; cols--) {
      throttle.request(size(cols))
      vi.advanceTimersByTime(10)
    }
    // 180 ms lang je 10 ms eine neue Größe: höchstens eine je 100 ms.
    expect(send).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(100)
    expect(send).toHaveBeenCalledTimes(3)
    expect(send).toHaveBeenLastCalledWith(size(101))
    vi.advanceTimersByTime(1_000)
    expect(send).toHaveBeenCalledTimes(3)
  })

  it('zehn Sekunden Ziehen: höchstens zehn je Sekunde, die letzte ist die Endgröße', () => {
    const send = vi.fn()
    const throttle = resizeThrottle(send, 100)
    for (let at = 0; at < 10_000; at += 16) {
      throttle.request(size(80 + (Math.floor(at / 16) % 60), 30))
      vi.advanceTimersByTime(16)
    }
    throttle.request(size(150, 50))
    vi.advanceTimersByTime(200)
    expect(send.mock.calls.length).toBeLessThanOrEqual(102)
    expect(send).toHaveBeenLastCalledWith(size(150, 50))
  })

  it('dieselbe Größe geht nicht doppelt raus, auch nicht die beim Anhängen', () => {
    const send = vi.fn()
    const throttle = resizeThrottle(send, 100, size(120))
    throttle.request(size(120))
    vi.advanceTimersByTime(200)
    throttle.request(size(100))
    throttle.request(size(120))
    vi.advanceTimersByTime(200)
    expect(send.mock.calls).toEqual([[size(100)], [size(120)]])
  })

  it('schickt keine leere Größe', () => {
    const send = vi.fn()
    const throttle = resizeThrottle(send, undefined)
    throttle.request(size(0, 0))
    throttle.request(size(80, 0))
    expect(send).not.toHaveBeenCalled()
  })

  it('ohne Pause wie bisher: jede neue Größe sofort', () => {
    const send = vi.fn()
    const throttle = resizeThrottle(send, undefined)
    throttle.request(size(100))
    throttle.request(size(101))
    expect(send.mock.calls).toEqual([[size(100)], [size(101)]])
  })

  it('nach dispose kommt nichts mehr', () => {
    const send = vi.fn()
    const throttle = resizeThrottle(send, 100)
    throttle.request(size(100))
    throttle.request(size(101))
    throttle.dispose()
    vi.advanceTimersByTime(500)
    expect(send).toHaveBeenCalledTimes(1)
  })
})

describe('Werte je Plattform', () => {
  it('unter Windows 100 ms Pause und höchstens 100 ms Warten aufs Layout', () => {
    expect(terminalSizingFor({ id: 'win32' })).toEqual({
      resizeIntervalMs: 100,
      layoutWaitMs: 100,
      tileFitQuietMs: 150,
      fullscreenFitIntervalMs: 100
    })
  })

  it('unter macOS bleibt alles wie vor 0a404c9: kein Warten, kein Bremsen', () => {
    expect(terminalSizingFor({ id: 'darwin' })).toEqual({})
  })
})

describe('Anpassen beim Ziehen am Fenster (T10)', () => {
  it('ohne Werte sofort, bei jeder Änderung (macOS)', () => {
    const fit = vi.fn()
    const scheduler = fitScheduler(fit, {})
    scheduler.request(false)
    scheduler.request(true)
    expect(fit).toHaveBeenCalledTimes(2)
  })

  it('Kacheln erst, wenn das Ziehen ruht', () => {
    const fit = vi.fn()
    const scheduler = fitScheduler(fit, { tileFitQuietMs: 150 })
    for (let step = 0; step < 20; step++) {
      scheduler.request(false)
      vi.advanceTimersByTime(16)
    }
    expect(fit).not.toHaveBeenCalled()
    vi.advanceTimersByTime(150)
    expect(fit).toHaveBeenCalledTimes(1)
  })

  it('das Vollbild im Takt: die erste sofort, dann höchstens eine je Takt, die letzte immer', () => {
    const fit = vi.fn()
    const scheduler = fitScheduler(fit, { fullscreenFitIntervalMs: 100 })
    for (let step = 0; step < 20; step++) {
      scheduler.request(true)
      vi.advanceTimersByTime(16)
    }
    // 320 ms Ziehen: sofort, bei 100, 200, 300 ms.
    expect(fit).toHaveBeenCalledTimes(4)
    vi.advanceTimersByTime(100)
    expect(fit).toHaveBeenCalledTimes(5)
    vi.advanceTimersByTime(1000)
    expect(fit).toHaveBeenCalledTimes(5)
  })

  it('nach dispose kommt nichts mehr', () => {
    const fit = vi.fn()
    const scheduler = fitScheduler(fit, { tileFitQuietMs: 150 })
    scheduler.request(false)
    scheduler.dispose()
    vi.advanceTimersByTime(500)
    expect(fit).not.toHaveBeenCalled()
  })
})
