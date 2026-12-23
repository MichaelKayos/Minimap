// Veraltete Antworten (agent-driven-interactions/26): nach Rückwechsel und Wiederaufnahme neu bestätigen.
import { describe, expect, it } from 'vitest'
import { readCheckpointView, type CheckpointView } from '@src/shared/interactions/checkpoint'
import { answerQuestion, confirmAnswers, evaluatePath, submittableAnswers } from '@src/shared/interactions/paths'
import { confirmedSteps, model, release, releaseSteps, roundTrip } from './paths.testutil'

/** Ein Stand nach Pilotteam mit Dauer, gespeichert und wieder gelesen. */
function resumedPilot(): CheckpointView {
  const view = confirmedSteps(release(), [
    ['zielgruppe', { option: 'pilot' }],
    ['feedback', { option: 'inbox' }],
    ['pilotdauer', { option: 'w2', comment: 'Urlaub im Team' }]
  ])
  const read = readCheckpointView(roundTrip(view))
  if (!read) throw new Error('Stand nicht lesbar')
  return read
}

const withSteps = (change: (step: (typeof releaseSteps)[number]) => object) =>
  model({ questions: releaseSteps.map((step) => change(step)) })

describe('Rückwechsel', () => {
  it('markiert die Antworten des zurückgekehrten Zweigs und verlangt erneute Bestätigung', () => {
    const pilot = resumedPilot()
    const all = confirmedSteps(release(), [['zielgruppe', { option: 'all' }]], pilot)
    const back = confirmedSteps(release(), [['zielgruppe', { option: 'pilot' }]], all)
    expect(back.branches.active['pilotdauer']).toMatchObject({ answers: { option: 'w2', comment: 'Urlaub im Team' } })
    const state = evaluatePath(release(), back)
    expect(state.questions['pilotdauer']).toEqual({ status: 'stale', cause: 'reactivated' })
    expect(state.blocking).toEqual(['pilotdauer'])
    expect(state.complete).toBe(false)
    expect(submittableAnswers(release(), back).map((answer) => answer.stepId)).toEqual(['zielgruppe', 'feedback'])

    const confirmed = confirmAnswers(release(), back, ['pilotdauer'])
    expect(evaluatePath(release(), confirmed)).toMatchObject({ complete: true, blocking: [] })
    expect(submittableAnswers(release(), confirmed)).toContainEqual({
      stepId: 'pilotdauer',
      optionId: 'w2',
      comment: 'Urlaub im Team'
    })
  })

  it('bestätigt keine inaktive, unbeantwortete oder unbekannte Frage', () => {
    const pilot = resumedPilot()
    const all = answerQuestion(release(), pilot, 'zielgruppe', { option: 'all' })
    const tried = confirmAnswers(release(), all, ['pilotdauer', 'starttag', 'fehlt'])
    expect(tried.branches.inactive['pilotdauer']?.confirmed).toBe(false)
    expect(tried.branches.active['starttag']).toBeUndefined()
  })

  it('eine geänderte Antwort ist ein neuer Entwurf und sperrt bis zur Bestätigung', () => {
    const changed = answerQuestion(release(), resumedPilot(), 'feedback', { option: 'review' })
    expect(evaluatePath(release(), changed).questions['feedback']).toEqual({ status: 'draft' })
    expect(evaluatePath(release(), changed).blocking).toEqual(['feedback'])
    expect(submittableAnswers(release(), changed).map((answer) => answer.stepId)).not.toContain('feedback')
  })

  it('eine gelöschte Antwort lässt die Pflichtfrage offen', () => {
    const cleared = answerQuestion(release(), resumedPilot(), 'feedback', undefined)
    expect(evaluatePath(release(), cleared).questions['feedback']).toEqual({ status: 'open' })
    expect(evaluatePath(release(), cleared).blocking).toEqual(['feedback'])
  })
})

describe('Wiederaufnahme mit neuer Fassung', () => {
  it('liest einen Stand ohne Grundlage und hält eine bestätigte Wurzelfrage ohne Empfehlung für gültig', () => {
    const old = { branches: { active: { feedback: { answers: { option: 'inbox' }, confirmed: true } }, inactive: {} } }
    const view = readCheckpointView(old)
    expect(view).toEqual(old)
    expect(evaluatePath(release(), view ?? old).questions['feedback']).toEqual({ status: 'confirmed' })
  })

  it('markiert eine Antwort, deren Empfehlung sich geändert hat', () => {
    const next = withSteps((step) => (step.id === 'zielgruppe' ? { ...step, recommendation: 'all' } : step))
    const state = evaluatePath(next, resumedPilot())
    expect(state.questions['zielgruppe']).toEqual({ status: 'stale', cause: 'recommendation_changed' })
    expect(state.complete).toBe(false)
    expect(submittableAnswers(next, resumedPilot()).map((answer) => answer.stepId)).not.toContain('zielgruppe')
  })

  it('markiert eine Antwort, deren Voraussetzung sich geändert hat', () => {
    const next = withSteps((step) =>
      step.id === 'pilotdauer' ? { ...step, when: { step: 'feedback', equals: 'inbox' } } : step
    )
    const state = evaluatePath(next, resumedPilot())
    expect(state.questions['pilotdauer']).toEqual({ status: 'stale', cause: 'prerequisite_changed' })
    expect(state.blocking).toEqual(['pilotdauer'])
  })

  it('bestätigt eine Frage, die mit der neuen Fassung aus dem inaktiven Zweig zurückkehrt', () => {
    const pilot = resumedPilot()
    const stored = confirmedSteps(release(), [['zielgruppe', { option: 'all' }]], pilot)
    const next = withSteps((step) =>
      step.id === 'pilotdauer' ? { ...step, when: { step: 'feedback', equals: 'inbox' } } : step
    )
    expect(evaluatePath(next, stored).blocking).toEqual(['pilotdauer', 'starttag'])
    const confirmed = confirmAnswers(next, stored, ['pilotdauer'])
    expect(evaluatePath(next, confirmed).questions['pilotdauer']).toEqual({ status: 'confirmed' })
    expect(confirmed.branches.active['pilotdauer']?.confirmed).toBe(true)
  })

  it('eine bestätigte abhängige Antwort ohne Grundlage gilt als veraltet', () => {
    const old = {
      branches: {
        active: {
          zielgruppe: { answers: { option: 'pilot' }, confirmed: true },
          pilotdauer: { answers: { option: 'w1' }, confirmed: true }
        },
        inactive: {}
      }
    }
    const state = evaluatePath(release(), old)
    expect(state.questions['pilotdauer']).toEqual({ status: 'stale', cause: 'prerequisite_changed' })
    expect(state.questions['zielgruppe']).toEqual({ status: 'stale', cause: 'recommendation_changed' })
  })

  it('eine neue Pflichtfrage sperrt den Abschluss, eine neue freiwillige nicht', () => {
    const resumed = resumedPilot()
    expect(evaluatePath(release(), resumed).complete).toBe(true)
    const required = model({ questions: [...releaseSteps, { id: 'budget', options: [{ id: 'klein' }] }] })
    expect(evaluatePath(required, resumed)).toMatchObject({ complete: false, blocking: ['budget'] })
    const optional = model({
      questions: [...releaseSteps, { id: 'budget', options: [{ id: 'klein' }], required: false }]
    })
    expect(evaluatePath(optional, resumed)).toMatchObject({ complete: true, blocking: [] })
  })

  it('eine entfernte Option macht die Antwort offen, der Entwurf bleibt gespeichert', () => {
    const next = withSteps((step) => (step.id === 'feedback' ? { ...step, options: [{ id: 'review' }] } : step))
    const resumed = resumedPilot()
    expect(evaluatePath(next, resumed).questions['feedback']).toEqual({ status: 'open' })
    expect(resumed.branches.active['feedback']?.answers).toEqual({ option: 'inbox' })
  })

  it('Freitext gilt als Antwort zur Klärung und geht als Text, nie als Auswahl', () => {
    const view = confirmedSteps(release(), [
      ['zielgruppe', { text: 'Nur das Supportteam' }],
      ['feedback', { option: 'inbox' }]
    ])
    expect(evaluatePath(release(), view)).toMatchObject({ complete: true, active: ['zielgruppe', 'feedback'] })
    expect(submittableAnswers(release(), view)[0]).toEqual({ stepId: 'zielgruppe', text: 'Nur das Supportteam' })
  })
})
