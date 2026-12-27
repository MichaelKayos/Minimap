import { describe, expect, it } from 'vitest'
import { baseContext, baseDigest, baseText, emptyBase } from '@src/shared/work-contexts/base-context'
import {
  relationOf,
  sendable,
  suggestContext,
  type ContextUse,
  type SessionLink
} from '@src/shared/work-contexts/session-links'
import { templateSections } from '@src/shared/work-contexts/templates'
import type { SectionLayout } from '@src/shared/work-contexts/structure'

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const feature = templateSections('feature')
const layouts: SectionLayout[] = feature.map(({ section, hidden, base }) => ({ section, kind: section, hidden, base }))
const rights = feature.map(({ right }) => right)
const entries = [
  { id: id(1), section: 'goal', text: 'Git-Leiste im Seitenbereich' },
  { id: id(2), section: 'open-tasks', text: 'P1 Tests ergänzen' },
  { id: id(3), section: 'done-tasks', text: 'Entwurf' },
  { id: id(4), section: 'decisions', text: 'Leiste bleibt rechts' },
  { id: id(5), section: 'architecture', text: 'Store je Ordner' },
  { id: id(6), section: 'blockers', text: 'Geheimer Blocker' }
]
const words = {
  kinds: Object.fromEntries(feature.map(({ section }) => [section, section])) as never,
  priorityName: (priority: number) => `P${priority}`,
  progress: (done: number, total: number) => `${done}/${total}`
}

describe('Grundkontext (Ticket 58)', () => {
  it('enthält nur freigegebene Ziele, Entscheidungen, Aufgaben und den Kurzfortschritt', () => {
    const base = baseContext(entries, layouts, rights)
    expect(base.sections.map((section) => section.section)).toEqual(['goal', 'open-tasks', 'decisions', 'done-tasks'])
    expect(JSON.stringify(base)).not.toContain('Store je Ordner')
    expect(base.progress).toMatchObject({ done: 1, open: 1 })
    const text = baseText('Git-Leiste', 3, base, words)
    expect(text).toContain('# Git-Leiste · V3')
    expect(text).toContain('- P1 Tests ergänzen')
    expect(text).toContain('1/2')
  })

  it('lässt private Abschnitte weg, auch mit gesetztem Grundkontext und im Fortschritt', () => {
    const closed = rights.map((right) =>
      right.section === 'goal' || right.section === 'done-tasks' ? { ...right, role: 'private' as const } : right
    )
    const base = baseContext(entries, layouts, closed)
    expect(base.sections.map((section) => section.section)).toEqual(['open-tasks', 'decisions'])
    expect(base.progress.done).toBe(0)
  })

  it('ändert die Prüfsumme bei geänderten Rechten ohne neue Revision', () => {
    const before = baseDigest(baseContext(entries, layouts, rights))
    const after = baseDigest(
      baseContext(
        entries,
        layouts,
        rights.map((right) => (right.section === 'decisions' ? { ...right, role: 'private' as const } : right))
      )
    )
    expect(before).toMatch(/^[0-9a-f]{16}$/)
    expect(after).not.toBe(before)
    expect(baseDigest(baseContext(entries, layouts, rights))).toBe(before)
  })

  it('ist ohne Einträge leer', () => {
    expect(emptyBase(baseContext([], layouts, rights))).toBe(true)
  })
})

const link = (change: Partial<SessionLink> = {}): SessionLink => ({
  session: 's1',
  contextId: id(1),
  origin: true,
  role: 'target',
  instance: 'codex',
  account: 'a',
  created: 1,
  updated: 1,
  ...change
})
const use = (change: Partial<ContextUse> = {}): ContextUse => ({
  session: 's1',
  contextId: id(1),
  revision: 3,
  commandId: 'c1',
  outcome: 'sent',
  at: 5,
  ...change
})
const attached = { revision: 3, digest: '0123456789abcdef' }

describe('Ursprung, Rolle und Fassung (D54)', () => {
  it('zeigt vor dem Versand den angehängten Kontext und verlangt bei Änderung neue Prüfung', () => {
    expect(relationOf(link({ attached }), [], { attachable: attached, revoked: false })).toEqual({
      kind: 'attached',
      revision: 3
    })
    const changed = { revision: 4, digest: attached.digest }
    expect(relationOf(link({ attached }), [], { attachable: changed, revoked: false })).toEqual({ kind: 'recheck' })
    expect(relationOf(link({ attached }), [], { revoked: false })).toEqual({ kind: 'recheck' })
    expect(sendable({ kind: 'recheck' })).toBe(false)
  })

  it('belegt nach dem Versand die verwendete Fassung, ein unklares Ergebnis getrennt', () => {
    expect(relationOf(link(), [use()], { revoked: false })).toEqual({ kind: 'used', revision: 3 })
    expect(relationOf(link(), [use({ outcome: 'unclear' })], { revoked: false })).toEqual({
      kind: 'unclear',
      revision: 3
    })
    // Eine Prüfung ohne Antwort ist kein Beleg.
    expect(relationOf(link(), [use({ outcome: 'pending' })], { revoked: false })).toEqual({ kind: 'without' })
  })

  it('unterscheidet entfernten Anhang, früheren Bezug und frühere Verwendung', () => {
    expect(relationOf(link({ role: 'none' }), [], { revoked: false })).toEqual({ kind: 'started-here' })
    expect(relationOf(link({ role: 'none', origin: false }), [], { revoked: false })).toEqual({ kind: 'earlier' })
    expect(relationOf(link({ role: 'none' }), [use({ revision: 2 })], { revoked: false })).toEqual({
      kind: 'earlier-used',
      revision: 2
    })
  })

  it('lässt den Widerruf vor früherer Freigabe gelten', () => {
    expect(relationOf(link({ attached }), [use()], { attachable: attached, revoked: true })).toEqual({
      kind: 'revoked'
    })
  })
})

describe('Vorschlag beim Start (D10, D31)', () => {
  it('nimmt Ticket vor Feature vor Arbeitskopie vor letzter Verwendung', () => {
    const all = [
      { id: 'a', checkout: true, lastUsed: 9 },
      { id: 'b', feature: true },
      { id: 'c', ticket: true }
    ]
    expect(suggestContext(all)).toEqual({ kind: 'single', id: 'c', reason: 'ticket' })
    expect(suggestContext(all.slice(0, 2))).toEqual({ kind: 'single', id: 'b', reason: 'feature' })
    expect(
      suggestContext([
        { id: 'a', lastUsed: 2 },
        { id: 'b', lastUsed: 5 }
      ])
    ).toEqual({
      kind: 'single',
      id: 'b',
      reason: 'recent'
    })
  })

  it('stellt einen Gleichstand begründet zur Wahl und lässt den Schnellstart frei', () => {
    expect(
      suggestContext([
        { id: 'a', checkout: true },
        { id: 'b', checkout: true }
      ])
    ).toEqual({
      kind: 'tie',
      ids: ['a', 'b'],
      reason: 'checkout'
    })
    expect(suggestContext([{ id: 'a' }, { id: 'b' }])).toEqual({ kind: 'none' })
    expect(suggestContext([])).toEqual({ kind: 'none' })
  })
})
