import { describe, expect, it, vi } from 'vitest'
import { createStartReport } from '../../../../src/main/diagnostics/start-report'

/** Eine Uhr, die der Test vorstellt: Beginn bei 1000, „jetzt“ nach Wahl. */
function setup() {
  const clock = {
    origin: 1_000,
    at: 1_000,
    now() {
      return this.at
    }
  }
  const log = { info: vi.fn() }
  return { clock, log, report: createStartReport(log, clock) }
}

describe('Zeile „start“ im Protokoll (technik/151)', () => {
  it('schreibt genau eine Zeile mit ready, window, first-paint und usable in Millisekunden ab Start', () => {
    const { clock, log, report } = setup()
    clock.at = 1_120
    report.ready()
    clock.at = 1_180
    report.window(7)

    report.rendered(7, { firstPaint: 1_400, usable: 1_650 })
    report.rendered(7, { firstPaint: 1_500, usable: 1_900 })

    expect(log.info).toHaveBeenCalledOnce()
    expect(log.info).toHaveBeenCalledWith('start', { ready: 120, window: 180, 'first-paint': 400, usable: 650 })
  })

  it('schreibt nichts, bevor Electron bereit ist und das Fenster steht', () => {
    const { log, report } = setup()

    report.rendered(1, { firstPaint: 1_400, usable: 1_650 })

    expect(log.info).not.toHaveBeenCalled()
  })

  it('zählt nur das erste Fenster, auch wenn ein späteres zuerst meldet', () => {
    const { clock, log, report } = setup()
    clock.at = 1_100
    report.ready()
    report.window(3)

    report.rendered(9, { firstPaint: 1_400, usable: 1_650 })
    expect(log.info).not.toHaveBeenCalled()
    report.rendered(3, { firstPaint: 1_300, usable: 1_500 })

    expect(log.info).toHaveBeenCalledWith('start', { ready: 100, window: 100, 'first-paint': 300, usable: 500 })
  })

  it('nimmt die erste Meldung, wenn die Seite des ersten Fensters nicht bekannt ist', () => {
    const { log, report } = setup()
    report.ready()
    report.window()

    report.rendered(5, { firstPaint: 1_300, usable: 1_500 })

    expect(log.info).toHaveBeenCalledOnce()
  })

  it('rechnet nie unter null, auch wenn die Uhren um einen Wert auseinanderliegen', () => {
    const { log, report } = setup()
    report.ready()
    report.window()

    report.rendered(5, { firstPaint: 990, usable: 1_500 })

    expect(log.info).toHaveBeenCalledWith('start', expect.objectContaining({ 'first-paint': 0 }))
  })
})
