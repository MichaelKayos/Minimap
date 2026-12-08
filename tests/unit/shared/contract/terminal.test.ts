import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { terminal } from '../../../../src/shared/contract/terminal'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Terminal', () => {
  it('nimmt als Größe nur ganze Zahlen ab 1', () => {
    expect(accepts(terminal.attach.input, { sessionId: 'abc', size: { cols: 80, rows: 24 } })).toBe(true)
    expect(accepts(terminal.resize.input, { sessionId: 'abc', size: { cols: 0, rows: 24 } })).toBe(false)
    expect(accepts(terminal.resize.input, { sessionId: 'abc', size: { cols: 80.5, rows: 24 } })).toBe(false)
  })

  it('schreibt nur Text', () => {
    expect(accepts(terminal.write.input, { sessionId: 'abc', data: '\r' })).toBe(true)
    expect(accepts(terminal.write.input, { sessionId: 'abc', data: 13 })).toBe(false)
  })

  it('prüft den gemeldeten Bildschirm', () => {
    const screen = { rows: [{ text: '> ', solid: '> ' }], cursorRow: 0, cursorColumn: 2 }
    expect(accepts(terminal.sendScreen.input, { requestId: 1, screen })).toBe(true)
    expect(accepts(terminal.sendScreen.input, { requestId: 1, screen: { ...screen, rows: ['> '] } })).toBe(false)
  })
})
