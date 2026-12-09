import { describe, expect, it, vi } from 'vitest'
import { rateLimit } from '../../../../src/main/diagnostics/rate-limit'
import { denyWindowOpen, frameNavigation, LINKS_PER_WINDOW, mayNavigate, openOutside } from '../../../../src/main/windows/window-guards'
import { frameUrl, PREVIEW_SCHEME } from '../../../../src/shared/preview-frame'

describe('Fenster bleiben bei der App', () => {
  it('lässt die Seite sich selbst neu laden, aber nirgends sonst hin', () => {
    const page = 'file:///C:/Programme/Minimap/resources/app.asar/out/renderer/index.html'
    expect(mayNavigate(page, page)).toBe(true)
    // Eine abgelegte Datei, ein Link aus der Vorschau, eine andere Seite der App.
    expect(mayNavigate('file:///C:/Users/x/Bild.png', page)).toBe(false)
    expect(mayNavigate('https://example.com/', page)).toBe(false)
    expect(mayNavigate(`${page}?anders`, page)).toBe(false)
    expect(mayNavigate(`${page}#teil`, page)).toBe(false)
    expect(mayNavigate('http://localhost:5173/', 'http://localhost:5173/')).toBe(true)
  })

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

  it('öffnet nie ein neues Fenster der App', () => {
    expect(denyWindowOpen()).toEqual({ action: 'deny' })
  })
})

describe('Rahmen der HTML-Vorschau bleiben bei ihrem Ticket (html-vorschau 4.3)', () => {
  const known = 'a'.repeat(64)
  const unknown = 'b'.repeat(64)
  const isTicket = (ticket: string): boolean => ticket === known

  it('lässt einen Rahmen zur Adresse eines gültigen Tickets', () => {
    expect(frameNavigation(frameUrl(known, 1), isTicket)).toEqual({ action: 'allow' })
  })

  it('macht aus http und https eine Anfrage mit genau dieser Adresse', () => {
    expect(frameNavigation('https://example.com/hilfe', isTicket)).toEqual({ action: 'ask', address: 'https://example.com/hilfe' })
    expect(frameNavigation('http://example.com/hilfe', isTicket)).toEqual({ action: 'ask', address: 'http://example.com/hilfe' })
  })

  it('verhindert alles andere', () => {
    for (const target of [
      frameUrl(unknown, 1),
      'https://user:geheim@example.com/',
      'file:///C:/x.html',
      'javascript:alert(1)',
      'data:text/html,x',
      'about:blank',
      `${PREVIEW_SCHEME}://${known}/andere.css`,
      ''
    ]) {
      expect(frameNavigation(target, isTicket), target).toEqual({ action: 'deny' })
    }
  })
})
