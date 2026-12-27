import { describe, expect, it } from 'vitest'
import {
  closingCause,
  factKey,
  factText,
  heldCount,
  routeFact,
  type Fact,
  type FactKind
} from '@src/shared/work-contexts/events'
import type { LifecycleState } from '@src/shared/work-contexts/lifecycle'

const contextId = '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01'
const fact = (kind: FactKind, recorded: number, extra: Partial<Fact> = {}): Fact => ({
  key: factKey('s1', 'r1', kind, String(recorded)),
  kind,
  subject: 'x',
  source: 'observed',
  at: recorded,
  text: kind,
  contextId,
  state: 'recorded',
  recorded,
  ...extra
})
const edit = { role: 'edit', confirm: false } as const

describe('eine Regel für jeden Anlass (Ticket 62)', () => {
  it.each<[FactKind, LifecycleState, Parameters<typeof routeFact>[2], ReturnType<typeof routeFact>]>([
    ['test', 'active', edit, 'apply'],
    ['files', 'active', edit, 'apply'],
    ['test', 'active', { role: 'edit', confirm: true }, 'record'],
    ['test', 'active', { role: 'suggest', confirm: true }, 'record'],
    ['test', 'active', undefined, 'record'],
    ['blocker', 'active', { role: 'suggest', confirm: true }, 'record'],
    ['test', 'paused', edit, 'hold'],
    ['files', 'completed', edit, 'hold'],
    ['test', 'archived', edit, 'hold'],
    ['commit', 'active', edit, 'record'],
    ['merge', 'paused', edit, 'record'],
    ['run', 'active', edit, 'record'],
    ['ci', 'active', edit, 'record']
  ])('%s bei %s mit %o wird %s', (kind, state, right, route) => {
    expect(routeFact(kind, state, right)).toBe(route)
  })
})

describe('Abschlussvorschlag nur bei neuem Anlass', () => {
  const merged = fact('merge', 10)
  it('nennt den jüngsten Merge oder Featureabschluss eines aktiven oder pausierten Stands', () => {
    const done = fact('feature-done', 20)
    expect(closingCause('active', { facts: [merged, done, fact('commit', 30)], decisions: [] })).toBe(done)
    expect(closingCause('paused', { facts: [merged], decisions: [] })).toBe(merged)
  })
  it('fragt nach „Später“ oder „Weiterarbeiten“ ohne neuen Anlass nicht erneut', () => {
    for (const decision of ['later', 'continue'] as const)
      expect(closingCause('active', { facts: [merged], decisions: [{ cause: merged.key, decision, at: 11 }] })).toBe(
        undefined
      )
    const again = fact('merge', 40)
    expect(
      closingCause('active', { facts: [merged, again], decisions: [{ cause: merged.key, decision: 'later', at: 11 }] })
    ).toBe(again)
  })
  it('schweigt bei abgeschlossenen und archivierten Ständen und ohne Anlass', () => {
    expect(closingCause('completed', { facts: [merged], decisions: [] })).toBe(undefined)
    expect(closingCause('archived', { facts: [merged], decisions: [] })).toBe(undefined)
    expect(closingCause('active', { facts: [fact('test', 1)], decisions: [] })).toBe(undefined)
    expect(closingCause('active', { facts: [fact('merge', 1, { outcome: 'failed' })], decisions: [] })).toBe(undefined)
  })
})

describe('Zeile und Zählung', () => {
  const words = {
    kinds: { test: 'Tests', files: 'Geändert' } as Record<FactKind, string>,
    outcomes: { passed: 'bestanden', failed: 'fehlgeschlagen', unknown: 'unbekannt' } as never
  }
  it('nennt Art, Ergebnis und Gegenstand; ohne Ergebnis nichts erfunden', () => {
    expect(factText({ kind: 'test', outcome: 'failed', subject: 'npm test' }, words)).toBe(
      'Tests · fehlgeschlagen · npm test'
    )
    expect(factText({ kind: 'files', subject: 'src/a.ts' }, words)).toBe('Geändert · src/a.ts')
  })
  it('zählt nur vorgemerkte Fakten', () => {
    expect(heldCount([fact('test', 1, { state: 'held' }), fact('files', 2), fact('test', 3, { state: 'held' })])).toBe(
      2
    )
  })
  it('bildet aus gleichen Teilen denselben Schlüssel', () => {
    expect(factKey('s', 'r', 'test', 'a')).toBe(factKey('s', 'r', 'test', 'a'))
    expect(factKey('s', 'r', 'test', 'a')).not.toBe(factKey('s', 'r2', 'test', 'a'))
  })
})
