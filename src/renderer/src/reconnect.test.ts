import { describe, expect, it } from 'vitest'
import { CONNECTION_LOST_EXIT_CODE } from '../../shared/terminal'
import { reconnects } from './reconnect'

describe('Von selbst neu verbinden (T9)', () => {
  it('nur wenn der Prozess der Terminals weg war, einmal', () => {
    expect(reconnects(CONNECTION_LOST_EXIT_CODE, false)).toBe(true)
    expect(reconnects(CONNECTION_LOST_EXIT_CODE, true)).toBe(false)
  })

  it('nicht nach einem Ende von attach selbst', () => {
    for (const code of [0, 1, 2, 129, 130]) expect(reconnects(code, false)).toBe(false)
  })

  it('unter macOS ohne Wirkung: Dort meldet kein Helfer diesen Code, node-pty nur echte Exit-Codes', () => {
    // Exit-Codes unter macOS sind 0–255 (Signale als 128 + n). Der Code des Helfers liegt außerhalb.
    expect(CONNECTION_LOST_EXIT_CODE).toBeLessThan(0)
    for (let code = 0; code <= 255; code += 1) expect(reconnects(code, false)).toBe(false)
  })
})
