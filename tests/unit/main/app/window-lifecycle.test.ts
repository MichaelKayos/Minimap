import { describe, expect, it } from 'vitest'
import { quitsWhenAllClosed, showsStartOnActivate } from '../../../../src/main/app/window-lifecycle'

// Die Verdrahtung an die Hülle prüft `compose.test.ts`.
describe('Fenster-Lebenszyklus der App', () => {
  it.each([
    ['win32', true],
    ['linux', true],
    ['darwin', false]
  ] as const)('%s: App beendet sich beim letzten Fenster: %s', (platform, quits) => {
    expect(quitsWhenAllClosed(platform)).toBe(quits)
  })

  it('zeigt bei „activate“ ohne Fenster die Startseite, sonst nichts', () => {
    expect(showsStartOnActivate(0)).toBe(true)
    expect(showsStartOnActivate(1)).toBe(false)
  })
})
