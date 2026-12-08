import { describe, expect, it } from 'vitest'
import { CONNECTION_LOST_EXIT_CODE } from '../../../../src/shared/terminal'
import { RECONNECT_AGAIN_AFTER_MS, reconnects } from '../../../../src/renderer/src/reconnect'

describe('Von selbst neu verbinden (T9)', () => {
  it('nur wenn der Prozess der Terminals weg war', () => {
    expect(reconnects(CONNECTION_LOST_EXIT_CODE, undefined, 1_000)).toBe(true)
  })

  it('nicht schon wieder kurz nach dem letzten Mal: kein Kreislauf aus Absturz und Neuverbinden', () => {
    const last = 10_000
    expect(reconnects(CONNECTION_LOST_EXIT_CODE, last, last + 2_000)).toBe(false)
    expect(reconnects(CONNECTION_LOST_EXIT_CODE, last, last + RECONNECT_AGAIN_AFTER_MS - 1)).toBe(false)
    // Lief es lange genug, verbindet ein späterer Absturz wieder von selbst.
    expect(reconnects(CONNECTION_LOST_EXIT_CODE, last, last + RECONNECT_AGAIN_AFTER_MS)).toBe(true)
  })

  it('nicht nach einem Ende von attach selbst', () => {
    for (const code of [0, 1, 2, 129, 130]) expect(reconnects(code, undefined, 1_000)).toBe(false)
  })

  it('unter macOS ohne Wirkung: Dort meldet kein Helfer diesen Code, node-pty nur echte Exit-Codes', () => {
    // Exit-Codes unter macOS sind 0–255 (Signale als 128 + n). Der Code des Helfers liegt außerhalb.
    expect(CONNECTION_LOST_EXIT_CODE).toBeLessThan(0)
    for (let code = 0; code <= 255; code += 1) expect(reconnects(code, undefined, 1_000)).toBe(false)
  })
})
