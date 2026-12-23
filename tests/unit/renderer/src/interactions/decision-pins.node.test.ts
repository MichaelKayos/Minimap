// Ticket 23 (Q58, Q59): Angeheftete Favoriten und Werkzeuge stehen als eigener Abschnitt oben in der Liste,
// unabhängig von Status und Zeitraum; Suche und Session gelten weiter. Ein angehefteter Eintrag steht nur einmal.
import { describe, expect, it } from 'vitest'
import { decisionSections, NO_FILTERS } from '@src/renderer/src/interactions/decision-list'
import type { FrameItem } from '@src/shared/interactions/frame'
import { sid } from '@tests/fakes/session-id'

const NOW = Date.UTC(2026, 11, 20, 12)
const question = { id: 'q', text: 'Welche Navigation?', options: [{ id: 'a', label: 'A' }] }
const item = (id: string, parts: Partial<FrameItem> = {}): FrameItem => ({
  interactionId: id,
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  question,
  changedAt: NOW - 60_000,
  ...parts
})

const open = item('o1', { title: 'Offene Frage' })
const closed = item('c1', { title: 'Alter Bericht', state: 'closed', changedAt: NOW - 30 * 86_400_000 })
const other = item('x1', { title: 'Anderes', sessionId: sid('s2') })
const nameOf = () => 'Session'
const context = (pinned: string[]) => ({ now: NOW, nameOf, pinned: new Set(pinned) })

describe('Angeheftete Einträge der Liste (Ticket 23)', () => {
  it('steht oben und nur dort, auch geschlossen', () => {
    const sections = decisionSections([open, closed, other], NO_FILTERS, context(['c1', 'o1']))
    expect(sections.map(({ id, items }) => [id, items.map((one) => one.interactionId)])).toEqual([
      ['pinned', ['o1', 'c1']],
      ['open', ['x1']]
    ])
  })

  it('bleibt bei Status- und Zeitfilter sichtbar, Suche und Session gelten', () => {
    const filters = { ...NO_FILTERS, status: 'open' as const, period: 'day' as const }
    expect(decisionSections([closed], filters, context(['c1'])).map(({ id }) => id)).toEqual(['pinned'])
    expect(decisionSections([closed], { ...NO_FILTERS, search: 'navigation x' }, context(['c1']))).toEqual([])
    expect(decisionSections([closed], { ...NO_FILTERS, session: sid('s2') }, context(['c1']))).toEqual([])
  })

  it('ohne Angeheftete gibt es den Abschnitt nicht', () => {
    expect(decisionSections([open], NO_FILTERS, context([])).map(({ id }) => id)).toEqual(['open'])
    expect(decisionSections([open], NO_FILTERS, { now: NOW, nameOf }).map(({ id }) => id)).toEqual(['open'])
  })
})
