// Inaktive Zweige (agent-driven-interactions/26): bleiben lokal gespeichert, wirken aber nirgends mit.
import { describe, expect, it } from 'vitest'
import { EMPTY_VIEW, readCheckpointView } from '@src/shared/interactions/checkpoint'
import {
  activeQuestions,
  answerQuestion,
  evaluatePath,
  reconcileBranches,
  submittableAnswers
} from '@src/shared/interactions/paths'
import { confirmedSteps, release, roundTrip } from './paths.testutil'

/** Prüfbeispiel aus fuehrung.md: Pilotteam mit Dauer und Kommentar, dann Wechsel zu „Alle Nutzer“. */
function switchedToAll() {
  const pilot = confirmedSteps(release(), [
    ['zielgruppe', { option: 'pilot' }],
    ['feedback', { option: 'inbox' }],
    ['pilotdauer', { option: 'w2', comment: 'Urlaub im Team' }]
  ])
  return { pilot, all: confirmedSteps(release(), [['zielgruppe', { option: 'all' }]], pilot) }
}

describe('inaktive Antworten', () => {
  it('bleiben samt Kommentar im lokalen Zweig und verlieren die Bestätigung', () => {
    const { all } = switchedToAll()
    expect(all.branches.inactive['pilotdauer']).toMatchObject({
      answers: { option: 'w2', comment: 'Urlaub im Team' },
      confirmed: false
    })
    expect(all.branches.active['pilotdauer']).toBeUndefined()
    expect(readCheckpointView(roundTrip(all))).toEqual(all)
  })

  it('erscheinen weder in der Übermittlung noch mit ihrem Kommentar', () => {
    const { pilot, all } = switchedToAll()
    expect(submittableAnswers(release(), pilot)).toEqual([
      { stepId: 'zielgruppe', optionId: 'pilot' },
      { stepId: 'feedback', optionId: 'inbox' },
      { stepId: 'pilotdauer', optionId: 'w2', comment: 'Urlaub im Team' }
    ])
    const sent = submittableAnswers(release(), all)
    expect(sent).toEqual([
      { stepId: 'zielgruppe', optionId: 'all' },
      { stepId: 'feedback', optionId: 'inbox' }
    ])
    expect(JSON.stringify(sent)).not.toContain('Urlaub')
  })

  it('zählen nicht für Fortschritt, Pflichtprüfung und Vorschau', () => {
    const { all } = switchedToAll()
    const state = evaluatePath(release(), all)
    expect(state.active).toEqual(['zielgruppe', 'feedback', 'starttag'])
    expect(state.inactive).toEqual(['pilotdauer', 'verlaengerung'])
    expect(state.progress).toEqual({ done: 2, total: 3 })
    expect(state.blocking).toEqual(['starttag'])
    expect(Object.keys(state.questions)).toEqual(['zielgruppe', 'feedback', 'starttag'])
    const done = confirmedSteps(release(), [['starttag', { option: 'mon' }]], all)
    expect(evaluatePath(release(), done)).toMatchObject({
      blocking: [],
      complete: true,
      progress: { done: 3, total: 3 }
    })
  })

  it('ein ungültiger Entwurf im inaktiven Zweig stört die Prüfung nicht', () => {
    const { all } = switchedToAll()
    const done = confirmedSteps(release(), [['starttag', { option: 'mon' }]], all)
    const garbage = {
      ...done,
      branches: {
        ...done.branches,
        inactive: { pilotdauer: { answers: { option: 'gibt-es-nicht' }, confirmed: true } }
      }
    }
    expect(evaluatePath(release(), garbage)).toMatchObject({ complete: true, blocking: [] })
    expect(submittableAnswers(release(), garbage).map((answer) => answer.stepId)).not.toContain('pilotdauer')
  })

  it('fließen nicht in die Bewertung, die nur aktive Fragen liest', () => {
    const { all } = switchedToAll()
    expect(activeQuestions(release(), all).active).not.toContain('pilotdauer')
  })

  it('reconcileBranches ordnet einen veralteten Stand neu und ist idempotent', () => {
    const { all } = switchedToAll()
    const misplaced = {
      ...all,
      branches: { active: { ...all.branches.active, ...all.branches.inactive }, inactive: {} }
    }
    expect(reconcileBranches(release(), misplaced)).toEqual(all)
    expect(reconcileBranches(release(), all)).toEqual(all)
  })

  it('legt Antworten auf Fragen, die das Modell nicht mehr kennt, in den inaktiven Zweig', () => {
    const view = answerQuestion(release(), EMPTY_VIEW, 'zielgruppe', { option: 'pilot' })
    const stray = {
      ...view,
      branches: { ...view.branches, active: { ...view.branches.active, alt: { answers: {}, confirmed: true } } }
    }
    const placed = reconcileBranches(release(), stray)
    expect(placed.branches.inactive['alt']).toEqual({ answers: {}, confirmed: false })
    expect(evaluatePath(release(), placed).active).not.toContain('alt')
  })
})
