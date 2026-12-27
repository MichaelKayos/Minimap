import { describe, expect, it } from 'vitest'
import { session } from '@tests/unit/builders'
import type { LinkView } from '@src/shared/work-contexts/links'
import { feature, ticket } from '@tests/unit/builders'
import { showsSuggestion, subjectOfView, suggestFor, untouched } from '@src/renderer/src/work-contexts/quick-start'

const link = (kind: LinkView['kind'], ref: string): LinkView => ({
  id: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f19',
  kind,
  ref,
  created: 1,
  status: 'current',
  here: true
})

describe('Vorschlag und Wiederverwendung beim nativen Schnellstart (Ticket 58)', () => {
  it('Ticket vor Feature vor Arbeitskopie vor letzter Verwendung', () => {
    const known = [
      { id: 'a', checkout: true, lastUsed: 9 },
      { id: 'b', checkout: false, links: [link('feature', '.scratch/git')] },
      { id: 'c', checkout: false, links: [link('ticket', '.scratch/git/issues/58.md')] }
    ]
    const subject = { ticket: '/repo/.scratch/git/issues/58.md', feature: '/repo/.scratch/git' }
    expect(suggestFor(known, subject)).toEqual({ kind: 'single', id: 'c', reason: 'ticket' })
    expect(suggestFor(known, { feature: subject.feature })).toEqual({ kind: 'single', id: 'b', reason: 'feature' })
    expect(suggestFor(known, {})).toEqual({ kind: 'single', id: 'a', reason: 'checkout' })
  })

  it('nimmt Ticket und Feature aus der Prüfseite oder dem Board des Hauptbereichs (D10, 58.4)', () => {
    const board = {
      tickets: [ticket({ path: '.scratch/git/issues/58.md', feature: 'git' })],
      features: [feature({ id: 'git', path: '.scratch/git' })]
    }
    expect(subjectOfView({ kind: 'review', path: '.scratch/git/issues/58.md' }, board)).toEqual({
      ticket: '.scratch/git/issues/58.md',
      feature: '.scratch/git'
    })
    expect(subjectOfView({ kind: 'board', feature: 'git' }, board)).toEqual({ feature: '.scratch/git' })
    // Ein unbekanntes Ticket nennt nur seinen Pfad; andere Ansichten nennen nichts.
    expect(subjectOfView({ kind: 'review', path: '.scratch/x/1.md' }, board)).toEqual({ ticket: '.scratch/x/1.md' })
    expect(subjectOfView({ kind: 'board', feature: 'fremd' }, board)).toEqual({})
    expect(subjectOfView({ kind: 'grid' }, board)).toEqual({})
  })

  it('ein Gleichstand bleibt eine Wahl mit Grund; ohne Treffer ein Schnellstart ohne Zuordnung', () => {
    const tie = [
      { id: 'a', checkout: true },
      { id: 'b', checkout: true }
    ]
    expect(suggestFor(tie, {})).toEqual({ kind: 'tie', ids: ['a', 'b'], reason: 'checkout' })
    expect(suggestFor([{ id: 'a', checkout: false }], {})).toEqual({ kind: 'none' })
    expect(suggestFor(tie, {}, 'b')).toMatchObject({ kind: 'single', id: 'b' })
  })

  it('nur ein freier Chat ohne Auftrag und Entwurf mit demselben Ziel wird wiederverwendet', () => {
    const chat = session({ kind: 'native', status: 'free' })
    expect(untouched(chat)).toBe(true)
    expect(untouched({ ...chat, lastMessage: 'Hallo' })).toBe(false)
    expect(untouched({ ...chat, hasNativeDraft: true })).toBe(false)
    expect(untouched({ ...chat, kind: 'terminal' })).toBe(false)
    const single = { kind: 'single', id: 'a', reason: 'checkout' } as const
    expect(showsSuggestion(single, { contextId: 'a' })).toBe(true)
    expect(showsSuggestion(single, { contextId: undefined })).toBe(false)
    expect(showsSuggestion({ kind: 'none' }, { contextId: undefined })).toBe(true)
    expect(showsSuggestion({ kind: 'tie', ids: ['a', 'b'], reason: 'recent' }, { choice: true })).toBe(true)
  })
})
