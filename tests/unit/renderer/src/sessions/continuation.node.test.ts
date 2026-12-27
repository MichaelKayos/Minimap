import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import type { ProviderTarget } from '@src/shared/sessions/provider-target'
import { blockWord, canOpen, continuationTargets, loadedCount } from '@src/renderer/src/sessions/continuation'

const target = (instanceId: string, kind: 'native' | 'terminal') => ({ instanceId, kind }) as unknown as ProviderTarget

describe('Fortsetzung in einem neuen Chat ohne DOM (Ticket 70)', () => {
  it('bietet nur native Ziele an, das eigene zuerst', () => {
    const all = [target('claude', 'terminal'), target('codex', 'native'), target('claude', 'native')]
    expect(continuationTargets(all, 'claude')).toEqual([target('claude', 'native'), target('codex', 'native')])
  })

  it('öffnet erst mit Ziel, Text und dem Material des gewählten Stands', () => {
    const form = { target: 'claude', contextId: 'a', text: 'Weiter', material: { contextId: 'a' }, busy: false }
    expect(canOpen(form)).toBe(true)
    expect(canOpen({ ...form, material: { contextId: 'b' } })).toBe(false)
    expect(canOpen({ ...form, contextId: '', material: undefined })).toBe(true)
    expect(canOpen({ ...form, text: '  ' })).toBe(false)
    expect(canOpen({ ...form, busy: true })).toBe(false)
  })

  it('zählt nachgeladene Stände des Quellchats, offene Vormerkungen nicht', () => {
    const uses = [
      { contextId: 'a', outcome: 'sent' },
      { contextId: 'a', outcome: 'unclear' },
      { contextId: 'b', outcome: 'pending' }
    ]
    expect(loadedCount(uses)).toBe(1)
  })

  it('nennt den Grund einer Sperre als Wort', () => {
    expect(blockWord('revoked', de.nativeContinuation)).toBe('Freigabe widerrufen')
    expect(blockWord('no-grant', de.nativeContinuation)).toBe('Kein Zugriff')
  })
})
