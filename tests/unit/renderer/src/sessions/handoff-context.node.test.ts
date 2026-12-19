import { describe, expect, it } from 'vitest'
import { contextMode, initialContext, sameVersion, withContext } from '@src/renderer/src/sessions/handoff-context'

describe('Arbeitsstand in der Übergabe (Ticket 59)', () => {
  it('hängt nur an einen nativen Chat mit bestätigten Anhängen an, sonst als kontrollierter Text', () => {
    expect(contextMode('native', 'confirmed')).toBe('attach')
    expect(contextMode('native', 'unavailable')).toBe('text')
    expect(contextMode('native', undefined)).toBe('text')
    expect(contextMode('terminal', 'confirmed')).toBe('text')
  })

  it('wählt das aktive Schreibziel der Quelle vor, sonst keinen Stand', () => {
    const active = [{ id: 'a' }, { id: 'b', state: 'active' as const }, { id: 'c', state: 'paused' as const }]
    expect(initialContext('b', active)).toBe('b')
    expect(initialContext('c', active)).toBe('')
    expect(initialContext(undefined, active)).toBe('')
    expect(initialContext('x', active)).toBe('')
  })

  it('gilt nur für dieselbe Fassung mit derselben Prüfsumme', () => {
    const confirmed = { revision: 4, digest: '0123456789abcdef' }
    expect(sameVersion(confirmed, { ...confirmed })).toBe(true)
    expect(sameVersion(confirmed, { ...confirmed, revision: 5 })).toBe(false)
    expect(sameVersion(confirmed, { ...confirmed, digest: 'fedcba9876543210' })).toBe(false)
    expect(sameVersion(confirmed, undefined)).toBe(false)
  })

  it('übernimmt den Grundkontext sichtbar in den Übergabetext, nur einmal', () => {
    expect(withContext('', '# Stand · V2\n')).toBe('# Stand · V2')
    expect(withContext('Weiter mit A', '# Stand · V2\n')).toBe('Weiter mit A\n\n# Stand · V2')
    expect(withContext('Weiter mit A\n\n# Stand · V2', '# Stand · V2\n')).toBe('Weiter mit A\n\n# Stand · V2')
  })
})
