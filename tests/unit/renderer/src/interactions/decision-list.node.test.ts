// Ticket 07: Liste, Zähler und nächstes Kürzelziel der Seite „Entscheidungen“ (ein Öffnen beim Eintreffen gibt es
// nicht mehr, Q97),
// geprüft an Testdaten für alle drei Zwecke (Entscheidung, Quiz, Bericht).
import { describe, expect, it } from 'vitest'
import {
  decisionSections,
  matchesFilters,
  nextPending,
  NO_FILTERS,
  openDecisions,
  sectionOf,
  sessionChoices,
  type ListFilters
} from '@src/renderer/src/interactions/decision-list'
import type { FrameItem } from '@src/shared/interactions/frame'
import { sid } from '@tests/fakes/session-id'

const HOUR = 60 * 60_000
const NOW = Date.UTC(2026, 11, 19, 12)
const question = {
  id: 'q',
  text: 'Welche Navigation?',
  options: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' }
  ]
}
const item = (id: string, parts: Partial<FrameItem> = {}): FrameItem => ({
  interactionId: id,
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  question,
  changedAt: NOW - HOUR,
  ...parts
})

const decision = item('d1', { title: 'Navigation vergleichen' })
const sentDecision = item('d2', {
  title: 'Benachrichtigungen',
  state: 'answered',
  sent: { kind: 'answer', optionId: 'a', delivery: 'stored' }
})
const quiz = item('q1', { title: 'Quiz Grundlagen', purpose: 'quiz', sessionId: sid('s2') })
const report = item('r1', { title: 'Bericht Prüfstand', purpose: 'report', state: 'published', sessionId: sid('s2') })
const info = item('n1', { title: 'Onboarding', state: 'published' })
const finished = item('f1', {
  title: 'Alte Frage',
  state: 'answered',
  sent: { kind: 'answer', optionId: 'b', delivery: 'delivered' },
  changedAt: NOW - 10 * 24 * HOUR
})
const all = [finished, info, report, quiz, sentDecision, decision]
const names: Record<string, string> = { s1: 'Produktplanung', s2: 'Frontend' }
const nameOf = (item: FrameItem) => names[item.sessionId]

describe('Zähler offener Entscheidungen', () => {
  it('zählt nur wartende Entscheidungen, keine Informationen, Quiz, Berichte oder gesendeten Antworten', () => {
    expect(openDecisions(all)).toBe(1)
  })

  it('zählt eine Entscheidung auch bei mehreren Ansichten derselben Frage einmal', () => {
    expect(openDecisions([decision, { ...decision, shownHere: false }, item('d3')])).toBe(2)
  })

  it('zählt ein Quiz oder einen Bericht nicht, auch wenn sie auf eine Antwort warten', () => {
    expect(openDecisions([quiz, item('r2', { purpose: 'report' })])).toBe(0)
  })
})

describe('Abschnitte der Liste', () => {
  it('ordnet offene Entscheidungen, Lernen und prüfen, Informationen und Abgeschlossene', () => {
    expect(all.map((one) => [one.interactionId, sectionOf(one)])).toEqual([
      ['f1', 'done'],
      ['n1', 'info'],
      ['r1', 'learn'],
      ['q1', 'learn'],
      ['d2', 'open'],
      ['d1', 'open']
    ])
  })

  it('zeigt Abschnitte in fester Folge, offene zuerst und darin wartende vor gesendeten', () => {
    const sections = decisionSections(all, NO_FILTERS, { now: NOW, nameOf })
    expect(sections.map(({ id, items }) => [id, items.map((one) => one.interactionId)])).toEqual([
      ['open', ['d1', 'd2']],
      ['learn', ['q1', 'r1']],
      ['info', ['n1']],
      ['done', ['f1']]
    ])
  })

  it('lässt eine zugestellte Antwort mit ausstehender Korrektur unter „Offen“, ohne sie zu zählen', () => {
    const corrected = { ...finished, pendingDelivery: 'offered' as const }
    expect(sectionOf(corrected)).toBe('open')
    expect(openDecisions([corrected])).toBe(0)
  })

  it('lässt leere Abschnitte weg', () => {
    expect(decisionSections([decision], NO_FILTERS, { now: NOW, nameOf }).map(({ id }) => id)).toEqual(['open'])
  })
})

describe('Suche und Filter', () => {
  const ids = (filters: Partial<ListFilters>) =>
    all
      .filter((one) => matchesFilters(one, { ...NO_FILTERS, ...filters }, { now: NOW, nameOf }))
      .map((one) => one.interactionId)

  it('durchsucht Titel, Fragetext und Session ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    expect(ids({ search: 'quiz' })).toEqual(['q1'])
    expect(ids({ search: 'FRONTEND' })).toEqual(['r1', 'q1'])
    expect(ids({ search: '  navigation  ' })).toEqual(['f1', 'n1', 'r1', 'q1', 'd2', 'd1'])
  })

  it('filtert nach Status: offen, Lernen und prüfen, abgeschlossen', () => {
    expect(ids({ status: 'open' })).toEqual(['d2', 'd1'])
    expect(ids({ status: 'learn' })).toEqual(['r1', 'q1'])
    expect(ids({ status: 'done' })).toEqual(['f1'])
  })

  it('filtert nach Zeitraum der letzten Änderung; ohne bekannte Zeit nur unter „Alle“', () => {
    const unknown = item('u1')
    delete unknown.changedAt
    const within = (period: ListFilters['period']) =>
      [...all, unknown]
        .filter((one) => matchesFilters(one, { ...NO_FILTERS, period }, { now: NOW, nameOf }))
        .map((one) => one.interactionId)
    expect(within('day')).toEqual(['n1', 'r1', 'q1', 'd2', 'd1'])
    expect(within('week')).toEqual(['n1', 'r1', 'q1', 'd2', 'd1'])
    expect(within('all')).toContain('u1')
    expect(within('all')).toContain('f1')
  })

  it('filtert nach Session', () => {
    expect(ids({ session: sid('s2') })).toEqual(['r1', 'q1'])
  })

  it('nennt jede Session der Liste einmal, nach Namen sortiert', () => {
    expect(sessionChoices(all, nameOf)).toEqual([
      { sessionId: 's2', name: 'Frontend' },
      { sessionId: 's1', name: 'Produktplanung' }
    ])
  })
})

describe('Nächste ausstehende Entscheidung', () => {
  const second = item('d3', { title: 'Zweite' })

  it('nimmt die erste wartende Entscheidung, ohne Auswahl die dringendste', () => {
    expect(nextPending(all, undefined)?.interactionId).toBe('d1')
  })

  it('geht reihum zur nächsten wartenden und überspringt Quiz, Bericht und gesendete', () => {
    const items = [decision, sentDecision, quiz, second]
    expect(nextPending(items, 'd1')?.interactionId).toBe('d3')
    expect(nextPending(items, 'd3')?.interactionId).toBe('d1')
  })

  it('findet ohne wartende Entscheidung nichts', () => {
    expect(nextPending([sentDecision, quiz, info], undefined)).toBeUndefined()
  })
})
