import { describe, expect, it, vi } from 'vitest'
import { rateLimit } from '../../../../src/main/diagnostics/rate-limit'
import { LINKS_PER_WINDOW, openOutside } from '../../../../src/main/windows/window-guards'

describe('Links aus einem Fenster', () => {
  it('gibt http und https an den Browser (A2)', () => {
    const open = vi.fn()
    openOutside('https://example.com/hilfe', open)
    expect(open).toHaveBeenCalledWith('https://example.com/hilfe')
  })

  it('gibt andere Schemas und Adressen mit Zugangsdaten nicht weiter', () => {
    const open = vi.fn()
    for (const url of [
      'file:///C:/Windows/System32/calc.exe',
      'javascript:alert(1)',
      'ms-settings:privacy',
      'https://user:geheim@example.com/',
      'nur Text',
      ''
    ]) {
      openOutside(url, open)
    }
    expect(open).not.toHaveBeenCalled()
  })

  it('öffnet aus einem Fenster höchstens fünf Links je zehn Sekunden (Nachlauf 01)', () => {
    const open = vi.fn()
    const limit = rateLimit(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)
    let now = 0
    const gate = (): boolean => limit.take(now).allowed
    for (let index = 0; index < 8; index++) openOutside('https://example.com/', open, gate)
    expect(open).toHaveBeenCalledTimes(5)
    now = 10_000
    openOutside('https://example.com/', open, gate)
    expect(open).toHaveBeenCalledTimes(6)
  })

  it('zählt Adressen, die nicht hinaus dürfen, nicht gegen die Grenze', () => {
    const open = vi.fn()
    const gate = vi.fn(() => true)
    openOutside('javascript:alert(1)', open, gate)
    expect(gate).not.toHaveBeenCalled()
  })
})
