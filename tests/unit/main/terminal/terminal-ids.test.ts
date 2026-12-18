// Die Terminal-Kennung (terminal/77, ADR 0026 Q37): Der Kern vergibt sie aus der Nummer der PTY; die Oberfläche
// liest sie nur über das Schema und rechnet nichts daraus.
import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { terminalIdSchema } from '@src/shared/brands'
import { ptyOfTerminal, terminalIdOf } from '@src/main/terminal/terminal-ids'

describe('terminalIdOf', () => {
  it('vergibt je PTY eine eigene Kennung, die das Schema annimmt', () => {
    const first = terminalIdOf(1)
    const second = terminalIdOf(2)
    expect(first).not.toBe(second)
    expect(v.is(terminalIdSchema, first)).toBe(true)
  })

  it('führt von der Kennung zurück zur PTY', () => {
    expect(ptyOfTerminal(terminalIdOf(42))).toBe(42)
  })

  it.each(['', 'shell-1', 't', 't0', 't-1', 't1.5', 'x12'])('kennt %j nicht als eigene Kennung', (raw) => {
    const read = v.safeParse(terminalIdSchema, raw)
    expect(read.success ? ptyOfTerminal(read.output) : undefined).toBeUndefined()
  })
})
