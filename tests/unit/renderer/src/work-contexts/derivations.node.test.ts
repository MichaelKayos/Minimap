import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import type { DerivationView } from '@src/shared/work-contexts/derivations'
import { canRecreate, canRelease, derivationOrigin, derivationState } from '@src/renderer/src/work-contexts/derivations'

const words = de.workContextDerivations
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const item = (patch: Partial<DerivationView> = {}): DerivationView => ({
  id,
  contextId: id,
  kind: 'summary',
  text: 'Kurz',
  digest: '0123456789abcdef',
  origin: {
    sources: [{ contextId: id, revision: 3, sections: ['goal', 'tests'], digest: '0123456789abcdef' }],
    creator: { kind: 'agent', session: 's1', agent: 'claude', account: 'konto' },
    recipient: { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' },
    purpose: 'read',
    at: 1
  },
  created: 1,
  status: { state: 'current', stale: false },
  ...patch
})

describe('Zeilen der Ableitungen (Ticket 64)', () => {
  it('nennt den Zustand als Wort, gesperrt mit Grund', () => {
    expect(derivationState(item(), words)).toBe('Aktuell')
    expect(derivationState(item({ status: { state: 'stale', stale: true } }), words)).toBe('Veraltet')
    expect(derivationState(item({ status: { state: 'locked', stale: false, cause: 'private' } }), words)).toBe(
      'Gesperrt · Quelle privat'
    )
    expect(derivationState(item({ status: { state: 'locked', stale: true, cause: 'paused' } }), words)).toBe(
      'Gesperrt · Kein Zugriff · Veraltet'
    )
    expect(derivationState(item({ status: { state: 'unclear', stale: false } }), words)).toBe('Herkunft unklar')
    expect(derivationState(item({ status: { state: 'unconfirmed', stale: false } }), words)).toBe(
      'Gesperrt bis geprüft'
    )
  })

  it('zeigt die Herkunft aus Ersteller, Zweck und Fassung der Quelle', () => {
    expect(derivationOrigin(item(), words)).toBe('claude · Lesen · V3 · 2 Abschnitte')
    expect(derivationOrigin(item({ origin: undefined }), words)).toBeUndefined()
  })

  it('bietet Neu erstellen und Freigeben nur, wo es passt', () => {
    expect(canRecreate(item())).toBe(true)
    expect(canRecreate(item({ kind: 'redacted' }))).toBe(false)
    expect(canRelease(item({ kind: 'redacted' }))).toBe(true)
    expect(canRelease(item({ kind: 'redacted', status: { state: 'released', stale: false } }))).toBe(false)
    // Gesperrt bis geprüft: Dieselbe Freigabe bestätigt nun auch die Herkunft (S-38).
    expect(canRelease(item({ kind: 'redacted', status: { state: 'unconfirmed', stale: false } }))).toBe(true)
    expect(canRelease(item())).toBe(false)
  })
})
