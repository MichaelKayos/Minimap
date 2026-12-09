import { describe, expect, it } from 'vitest'
import type { PtyExit } from '../../../../../src/shared/terminal'
import { RECONNECT_AGAIN_AFTER_MS, reconnects } from '../../../../../src/renderer/src/sessions/reconnect'

const lost: PtyExit = { kind: 'host-lost' }

describe('Von selbst neu verbinden (T9)', () => {
  it('nur wenn der Prozess der Terminals weg war', () => {
    expect(reconnects(lost, undefined, 1_000)).toBe(true)
  })

  it('nicht schon wieder kurz nach dem letzten Mal: kein Kreislauf aus Absturz und Neuverbinden', () => {
    const last = 10_000
    expect(reconnects(lost, last, last + 2_000)).toBe(false)
    expect(reconnects(lost, last, last + RECONNECT_AGAIN_AFTER_MS - 1)).toBe(false)
    // Lief es lange genug, verbindet ein späterer Absturz wieder von selbst.
    expect(reconnects(lost, last, last + RECONNECT_AGAIN_AFTER_MS)).toBe(true)
  })

  it('nicht nach einem Ende von attach selbst', () => {
    for (const code of [0, 1, 2, 129, 130]) {
      expect(reconnects({ kind: 'exited', code, beforeOutput: false, killed: false }, undefined, 1_000)).toBe(false)
    }
    expect(reconnects({ kind: 'start-timeout' }, undefined, 1_000)).toBe(false)
    expect(reconnects({ kind: 'open-failed', error: 'x' }, undefined, 1_000)).toBe(false)
  })
})
