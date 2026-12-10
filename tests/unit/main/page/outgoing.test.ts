import { describe, expect, it, vi } from 'vitest'
import { app } from '../../../../src/shared/contract/app'
import { checkOutgoing, outgoingCheckOf } from '../../../../src/main/page/outgoing'

const wrong = '300' as unknown

describe('Art der Prüfung je Build (technik/171)', () => {
  it('wirft in Vitest, protokolliert im Entwicklungs- und E2E-Build, prüft im ausgelieferten nicht', () => {
    expect(outgoingCheckOf({ MODE: 'test', DEV: true })).toBe('throw')
    expect(outgoingCheckOf({ MODE: 'development', DEV: true })).toBe('log')
    expect(outgoingCheckOf({ MODE: 'production', DEV: false, MINIMAP_CHECK_OUTGOING: 'log' })).toBe('log')
    expect(outgoingCheckOf({ MODE: 'production', DEV: false })).toBe('off')
  })

  it('dieser Lauf ist Vitest: Er wirft', () => {
    expect(outgoingCheckOf(import.meta.env)).toBe('throw')
    expect(() => checkOutgoing(app.sidebarWidthChanged, wrong, vi.fn())).toThrow(
      'Ereignis app.sidebar-width-changed passt nicht zum Vertrag'
    )
  })
})

describe('checkOutgoing', () => {
  it('meldet im Entwicklungs- und E2E-Build den Befund, ohne zu werfen', () => {
    const report = vi.fn()
    checkOutgoing(app.sidebarWidthChanged, wrong, report, 'log')
    checkOutgoing(app.sidebarWidthChanged, 300, report, 'log')
    expect(report).toHaveBeenCalledOnce()
    expect(String(report.mock.calls[0]?.[0])).toContain('passt nicht zum Vertrag')
  })

  it('lässt im ausgelieferten Build einen falschen Wert ungeprüft hinaus: nichts wirft, nichts wird gemeldet', () => {
    const report = vi.fn()
    expect(() => checkOutgoing(app.sidebarWidthChanged, wrong, report, 'off')).not.toThrow()
    expect(report).not.toHaveBeenCalled()
  })

  it('wirft nicht und meldet nichts, wenn der Wert passt', () => {
    const report = vi.fn()
    for (const check of ['throw', 'log', 'off'] as const) checkOutgoing(app.sidebarWidthChanged, 300, report, check)
    expect(report).not.toHaveBeenCalled()
  })
})
