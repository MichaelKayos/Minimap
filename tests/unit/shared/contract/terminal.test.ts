import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { terminal } from '@src/shared/contract/terminal'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Terminal', () => {
  it('nimmt als Größe nur ganze Zahlen ab 1', () => {
    expect(accepts(terminal.attach.input, { sessionId: 'abc', size: { cols: 80, rows: 24 } })).toBe(true)
    expect(accepts(terminal.resize.input, { terminalId: 't1', size: { cols: 80, rows: 24 } })).toBe(true)
    expect(accepts(terminal.resize.input, { terminalId: 't1', size: { cols: 0, rows: 24 } })).toBe(false)
    expect(accepts(terminal.resize.input, { terminalId: 't1', size: { cols: 80.5, rows: 24 } })).toBe(false)
  })

  it('schreibt nur Text', () => {
    expect(accepts(terminal.write.input, { terminalId: 't1', data: '\r' })).toBe(true)
    expect(accepts(terminal.write.input, { terminalId: 't1', data: 13 })).toBe(false)
  })

  // terminal/77: ein Vertrag für alle Arten, nach der Kennung, die der Kern mit `opened` nennt.
  it('nennt jedes Terminal mit seiner Kennung, nicht mit Session oder Nummer der Shell', () => {
    expect(accepts(terminal.write.input, { sessionId: 'abc', data: '\r' })).toBe(false)
    expect(accepts(terminal.ack.input, { terminalId: 't1', chars: 10 })).toBe(true)
    expect(accepts(terminal.ack.input, { terminalId: 't1', chars: 0 })).toBe(false)
    expect(accepts(terminal.close.input, { terminalId: '' })).toBe(false)
    expect(accepts(terminal.data.value, { terminalId: 't1', phase: 'live', data: 'x' })).toBe(true)
    expect(accepts(terminal.exit.value, { terminalId: 't1', kind: 'shell', exit: { kind: 'host-lost' } })).toBe(true)
    expect(accepts(terminal.exit.value, { terminalId: 't1', kind: 'anderes', exit: { kind: 'host-lost' } })).toBe(false)
  })

  it('meldet das Öffnen nur mit Verbindung, Kennung und Art', () => {
    const connection = '6f1d1c55-3c3e-4a1e-9a43-1f0f6d2b7c11'
    expect(accepts(terminal.opened.value, { connection, terminalId: 't1', kind: 'direct' })).toBe(true)
    expect(accepts(terminal.opened.value, { terminalId: 't1', kind: 'direct' })).toBe(false)
    expect(accepts(terminal.opened.value, { connection: 'c1', terminalId: 't1', kind: 'direct' })).toBe(false)
    expect(terminal.opened.key).toBe('connection')
    expect([terminal.data.key, terminal.exit.key]).toEqual(['terminalId', 'terminalId'])
  })

  it('prüft den gemeldeten Bildschirm', () => {
    const screen = { rows: [{ text: '> ', solid: '> ' }], cursorRow: 0, cursorColumn: 2 }
    expect(accepts(terminal.sendScreen.input, { requestId: 1, screen })).toBe(true)
    expect(accepts(terminal.sendScreen.input, { requestId: 1, screen: { ...screen, rows: ['> '] } })).toBe(false)
  })
})
