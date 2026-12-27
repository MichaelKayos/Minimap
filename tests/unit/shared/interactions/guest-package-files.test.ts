// Ticket 10: Freigegebene Dateikopien kommen über das eigene Schema (`minimap-interaction://files/<id>`);
// direkte Netzzugriffe bleiben gesperrt (Netz erst mit Ticket 35).
import { describe, expect, it } from 'vitest'
import {
  allowsPackageRequest,
  grantedFileOf,
  grantedFileType,
  PACKAGE_CSP
} from '@src/shared/interactions/guest-package'

describe('Adressen der Dateikopien', () => {
  it('nimmt genau eine ID unter dem Host files an', () => {
    expect(grantedFileOf('minimap-interaction://files/plan')).toBe('plan')
    expect(allowsPackageRequest('minimap-interaction://files/plan')).toBe(true)
    for (const other of [
      'minimap-interaction://files/',
      'minimap-interaction://files/a/b',
      'minimap-interaction://files/..',
      'minimap-interaction://nutzer:pw@files/plan',
      'minimap-studio://files/plan',
      'http://files/plan'
    ])
      expect(grantedFileOf(other), other).toBeUndefined()
  })

  it('liefert nur bekannte Endungen aus', () => {
    expect(grantedFileType('docs/bild.png')).toBe('image/png')
    expect(grantedFileType('docs/daten.json')).toBe('application/json; charset=utf-8')
    expect(grantedFileType('docs/programm.exe')).toBeUndefined()
  })

  it('direkte Netzzugriffe bleiben gesperrt: keine Anfrage nach draußen, keine connect-src', () => {
    for (const denied of ['http://127.0.0.1/', 'https://example.com/daten', 'ws://localhost:1/', 'wss://x.test/'])
      expect(allowsPackageRequest(denied), denied).toBe(false)
    expect(PACKAGE_CSP).not.toMatch(/connect-src/)
  })
})
