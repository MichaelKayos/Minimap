// Kriterium 4: decision, quiz und report unabhängig von Wartemodus und Darstellung; frühere Auswahlfragen
// funktionieren weiterhin; unbekannte Zwecke werden abgelehnt.
import { describe, expect, it } from 'vitest'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import { defaultPurpose, LEVELS, PURPOSES, resolveFraming, WAIT_MODES } from '@src/shared/interactions/purposes'
import { RESPONSE_KINDS, submitResponse } from '@src/shared/interactions/responses'
import { ok, opened, T0 } from './interactions.testutil'

const matrix = PURPOSES.flatMap((purpose) =>
  WAIT_MODES.flatMap((mode) => LEVELS.map((level) => [purpose, mode, level] as const))
)

/** Die erste Antwort, die ein Zweck annimmt, mit passender Nutzlast. */
const firstResponse = {
  decision: { kind: 'answer', payload: { optionId: 'pilot' } },
  quiz: {
    kind: 'quiz_result',
    payload: { quizId: 'basics', quizVersion: 1, attemptId: 'try-1', scope: 'aggregate', score: 1, possible: 2 }
  },
  report: { kind: 'request', payload: { action: 'ticket-draft', data: { findingIds: ['server'] } } }
} as const

const choice = {
  type: 'choice',
  options: [
    { id: 'pilot', label: 'Pilotteam' },
    { id: 'all', label: 'Alle Nutzer' }
  ]
}

describe('Zweck, Wartemodus und Stufe', () => {
  it.each(matrix)('nimmt %s mit %s und %s an', (purpose, mode, level) => {
    const args = { requestKey: 'k1', purpose, mode, level, content: { type: 'scope', subject: 'x' } }
    expect(readCreateRequest(args)).toMatchObject({ purpose, mode, level })
  })

  it.each(matrix)('%s mit %s und %s nimmt seine Antwort unabhängig vom Modus an', (purpose, mode, level) => {
    const interaction = opened({ requestKey: 'k1', purpose, mode, level, content: choice })
    const response = { eventId: 'e1', version: 1, ...firstResponse[purpose] }
    const submitted = ok(submitResponse(interaction, response, T0))
    expect(submitted.event).toMatchObject({ kind: firstResponse[purpose].kind, sequence: 1 })
  })

  it('leitet den Zweck ohne Angabe aus dem Inhaltstyp ab', () => {
    expect(defaultPurpose('quiz')).toBe('quiz')
    expect(defaultPurpose('report')).toBe('report')
    expect(defaultPurpose('architecture')).toBe('report')
    expect(defaultPurpose('style')).toBe('decision')
    expect(defaultPurpose('choice')).toBe('decision')
  })

  it('gibt Quiz und Bericht ohne Angabe den Modus informational, Entscheidungen blocking', () => {
    expect(resolveFraming({}, 'quiz')).toEqual({ purpose: 'quiz', mode: 'informational', level: 'quick' })
    expect(resolveFraming({}, 'report')).toEqual({ purpose: 'report', mode: 'informational', level: 'quick' })
    expect(resolveFraming({}, 'budget')).toEqual({ purpose: 'decision', mode: 'blocking', level: 'quick' })
    expect(resolveFraming({ purpose: 'report' }, 'choice')).toEqual({
      purpose: 'report',
      mode: 'informational',
      level: 'quick'
    })
  })

  it('öffnet informative Interaktionen als published, alle anderen als pending', () => {
    expect(opened({ requestKey: 'k1', mode: 'informational', content: choice }).state).toBe('published')
    expect(opened({ requestKey: 'k1', mode: 'non-blocking', content: choice }).state).toBe('pending')
  })
})

describe('frühere Auswahlfragen', () => {
  const legacy = {
    requestKey: 'navigation-1',
    title: 'Navigation auswählen',
    mode: 'blocking',
    level: 'quick',
    content: { ...choice, recommendedId: 'pilot' },
    schema: { type: 'object', properties: { optionId: { enum: ['pilot', 'all'] } }, required: ['optionId'] }
  }

  it('gilt ohne purpose als decision und bleibt beantwortbar', () => {
    const interaction = opened(legacy)
    expect(interaction).toMatchObject({ purpose: 'decision', mode: 'blocking', state: 'pending' })
    const submitted = ok(submitResponse(interaction, { eventId: 'e1', version: 1, ...firstResponse.decision }, T0))
    expect(submitted.interaction.state).toBe('answered')
    expect(submitted.event.payload).toEqual({ optionId: 'pilot' })
  })

  it('wählt mit einer Empfehlung nichts vor', () => {
    const interaction = opened(legacy)
    expect(interaction.events).toEqual([])
    expect(interaction.state).toBe('pending')
  })
})

describe('unbekannte Zwecke', () => {
  it.each(['poll', 'Decision', 'survey', ''])('lehnt %j mit unsupported ab', (purpose) => {
    const args = { requestKey: 'k1', purpose, content: choice }
    expect(readCreateRequest(args)).toEqual({ reason: 'unsupported', path: '/purpose' })
  })

  it('unterscheidet einen falschen Wert (invalid_input) von einem unbekannten (unsupported)', () => {
    expect(resolveFraming({ purpose: ['decision'] }, 'choice')).toEqual({
      reason: 'invalid_input',
      path: '/purpose',
      rule: 'wrong_type'
    })
    expect(resolveFraming({ purpose: 'vote' }, 'choice')).toEqual({ reason: 'unsupported', path: '/purpose' })
  })

  it('lässt einen Zweck nur seine Antworten senden', () => {
    expect(RESPONSE_KINDS.report).not.toContain('answer')
    const report = opened({ requestKey: 'k1', purpose: 'report', content: choice })
    const response = { eventId: 'e1', version: 1, ...firstResponse.decision }
    expect(submitResponse(report, response, T0)).toEqual({ reason: 'unsupported', path: '/kind' })
  })
})
