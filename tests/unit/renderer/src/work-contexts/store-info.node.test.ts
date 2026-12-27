import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { restoredText, storeSize } from '@src/renderer/src/work-contexts/store-info'

// Platzbedarf und Rücksicherung des Arbeitsstand-Bestands als Wert und Wort (S-60, S-61; ADR 0028).

describe('Platzbedarf des Bestands (S-60)', () => {
  it('nennt kleine Bestände in KB und größere in MB mit einer Stelle', () => {
    expect(storeSize(0, 'de-DE')).toBe('0 kB')
    expect(storeSize(90 * 1024, 'de-DE')).toBe('90 kB')
    expect(storeSize(Math.round(1.25 * 1024 * 1024), 'de-DE')).toBe('1,3 MB')
    expect(storeSize(3 * 1024 * 1024 * 1024, 'en-US')).toBe('3 GB')
  })
})

describe('Erneut angewendet nach einer Rücksicherung (S-61)', () => {
  it('nennt nichts ohne Rücksicherung und sonst Zustandswort mit Zahlen, ohne Namen', () => {
    const words = de.workContextDeletion.restored
    expect(restoredText({ contexts: 0, grants: 0 }, words)).toBeUndefined()
    expect(restoredText({ contexts: 2, grants: 1 }, words)).toBe(
      'Nach Rücksicherung erneut angewendet · 2 Stände gelöscht · 1 Freigabe widerrufen'
    )
    expect(restoredText({ contexts: 1, grants: 0 }, words)).toBe(
      'Nach Rücksicherung erneut angewendet · 1 Stand gelöscht'
    )
    expect(restoredText({ contexts: 0, grants: 3 }, en.workContextDeletion.restored)).toBe(
      'Reapplied after restore · 3 grants revoked'
    )
  })
})
