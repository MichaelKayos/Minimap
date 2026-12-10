import { describe, expect, it, vi } from 'vitest'
import { reportUncaught, uiErrorReport } from '../../../../../src/renderer/src/errors/report-error'

describe('Fehler der Oberfläche fürs Protokoll (A15)', () => {
  it('schickt Art, Meldung und gekürzte Aufrufstellen', () => {
    const error = new TypeError('x ist undefined')
    error.stack = [
      'TypeError: x ist undefined',
      ...Array.from({ length: 12 }, (_, i) => `    at f${i} (app.js:${i}:1)`)
    ].join('\n')
    expect(uiErrorReport('Vorschau darstellen', error)).toEqual({
      operation: 'Vorschau darstellen',
      type: 'TypeError',
      message: 'x ist undefined',
      frames: Array.from({ length: 8 }, (_, i) => `at f${i} (app.js:${i}:1)`)
    })
  })

  it('lässt die Meldung eines JSON-Fehlers weg: Sie enthält Teile der Datei', () => {
    let error: unknown
    try {
      JSON.parse('{"geheim": ')
    } catch (caught) {
      error = caught
    }
    expect(uiErrorReport('Lesen', error).message).toBeUndefined()
  })

  it('kürzt lange Meldungen und nimmt auch Nicht-Fehler', () => {
    expect(uiErrorReport('a'.repeat(300), 'b'.repeat(2000))).toEqual({
      operation: 'a'.repeat(200),
      type: 'Error',
      message: 'b'.repeat(1000),
      frames: []
    })
  })

  it('meldet nicht abgefangene Fehler und abgelehnte Promises', () => {
    const target = new EventTarget()
    const send = vi.fn()
    reportUncaught(target, send)
    target.dispatchEvent(Object.assign(new Event('error'), { error: new RangeError('zu groß'), message: 'zu groß' }))
    target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new Error('abgelehnt') }))
    expect(send.mock.calls.map(([report]) => [report.operation, report.type, report.message])).toEqual([
      ['Nicht abgefangener Fehler', 'RangeError', 'zu groß'],
      ['Unbehandelte Ablehnung', 'Error', 'abgelehnt']
    ])
  })
})
