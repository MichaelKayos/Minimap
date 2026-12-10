import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/session-access/cases.json'
import {
  isChanging,
  nextAccess,
  noAccess,
  writersOf,
  type AccessEvent,
  type SessionAccess
} from '../../../../src/shared/sessions/session-access'

/** Jede Session, die irgendwo vorkommt: angehängt, endend (auch unter neuer ID) oder fortgesetzt. */
function sessionsIn(state: SessionAccess): string[] {
  const ending = Object.values(state.terminals.ending).flatMap(({ sessionId, movedTo }) => [
    sessionId,
    ...(movedTo ? [movedTo] : [])
  ])
  return [...new Set([...Object.keys(state.terminals.attached), ...ending, ...Object.keys(state.resuming)])]
}

/** Spielt den Fall durch und prüft die Wirkungen; das Ergebnis nennt die Schritte, nach denen die Invariante nicht hält. */
function play(steps: (typeof table.cases)[number]['steps']): string[] {
  let state = noAccess
  const broken: string[] = []
  steps.forEach(({ event, effects }, index) => {
    const step = nextAccess(state, event as AccessEvent)
    expect(step.effects, `Schritt ${index + 1}: ${event.type}`).toEqual(effects)
    state = step.state
    for (const sessionId of sessionsIn(state)) {
      if (writersOf(state, sessionId) > 1) broken.push(`Schritt ${index + 1}: ${sessionId}`)
    }
  })
  return broken
}

const [gaps, cases] = [
  table.cases.filter((entry) => 'knownGap' in entry),
  table.cases.filter((entry) => !('knownGap' in entry))
]

describe('Zugang zu einer Session (fixtures/session-access)', () => {
  it.each(cases)('$note', ({ steps }) => {
    expect(play(steps), table.invariant).toEqual([])
  })

  // Nicht verdecken: Die Lücke ist sichtbar, bis ihr Ticket sie schließt.
  it.each(gaps)('$note (bekannte Lücke)', ({ steps }) => {
    expect(play(steps), table.knownGaps).not.toEqual([])
  })
})

describe('Abfragen', () => {
  it('nennt eine Session im Wandel, solange sie fortgesetzt oder beendet wird', () => {
    const resuming = nextAccess(noAccess, { type: 'resume-begin', resume: 1, sessionId: 's', owner: 1 }).state
    expect(isChanging(resuming, 's')).toBe(true)
    const stopping = nextAccess(noAccess, { type: 'stop-begin', sessionId: 's' }).state
    expect(isChanging(stopping, 's')).toBe(true)
    expect(isChanging(nextAccess(stopping, { type: 'stop-done', sessionId: 's' }).state, 's')).toBe(false)
  })

  it('übergeht Antworten für ein unbekanntes Anhängen', () => {
    for (const event of [
      { type: 'looked-up', attempt: 9 },
      { type: 'checked', attempt: 9 },
      { type: 'attach-end', attempt: 9 },
      { type: 'resume-done', resume: 9, sessionId: 's', keep: true }
    ] as const) {
      expect(nextAccess(noAccess, event)).toEqual({ state: noAccess, effects: [] })
    }
  })
})
