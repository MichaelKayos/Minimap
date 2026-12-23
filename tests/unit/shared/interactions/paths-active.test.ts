// Fragepfade (agent-driven-interactions/26): Bedingungen über stabile IDs, mehrere Ebenen, Fehler im Modell.
import { describe, expect, it } from 'vitest'
import { EMPTY_VIEW } from '@src/shared/interactions/checkpoint'
import { activeQuestions, answerQuestion, evaluatePath } from '@src/shared/interactions/paths'
import { readQuestionModel } from '@src/shared/interactions/question-model'
import { model, release, releaseSteps } from './paths.testutil'

const choose = (steps: [string, string][]) => {
  let view = EMPTY_VIEW
  for (const [id, option] of steps) view = answerQuestion(release(), view, id, { option })
  return view
}

describe('readQuestionModel', () => {
  it('liest Fragen mit stabilen IDs, Bedingung, Pflicht und Empfehlung', () => {
    const read = release()
    expect(read.questions.map((question) => question.id)).toEqual([
      'zielgruppe',
      'feedback',
      'pilotdauer',
      'verlaengerung',
      'starttag'
    ])
    expect(read.questions[0]).toMatchObject({ required: true, recommendation: 'pilot' })
    expect(read.questions[3]).toMatchObject({ required: false, when: { step: 'pilotdauer', equals: 'w1' } })
  })

  it('weist ungültige IDs, doppelte Fragen und Optionen und eine fremde Empfehlung mit Pfad ab', () => {
    const [first, second] = releaseSteps
    expect(readQuestionModel({ questions: [{ ...first, id: 'ziel gruppe' }] })).toEqual({
      reason: 'invalid_input',
      path: '/questions/0/id'
    })
    expect(readQuestionModel({ questions: [first, { ...second, id: 'zielgruppe' }] })).toMatchObject({
      reason: 'invalid_input'
    })
    const twice = { ...first, options: [{ id: 'pilot' }, { id: 'pilot' }] }
    expect(readQuestionModel({ questions: [twice] })).toMatchObject({ reason: 'invalid_input' })
    expect(readQuestionModel({ questions: [{ ...first, recommendation: 'alle' }] })).toMatchObject({
      reason: 'invalid_input'
    })
    expect(readQuestionModel({ questions: [{ ...first, when: { step: 'x' } }] })).toMatchObject({
      reason: 'invalid_input'
    })
  })
})

describe('activeQuestions', () => {
  it('folgt den Bedingungen über mehrere Ebenen', () => {
    expect(activeQuestions(release(), EMPTY_VIEW)).toEqual({ active: ['zielgruppe', 'feedback'], problems: [] })
    expect(activeQuestions(release(), choose([['zielgruppe', 'pilot']])).active).toEqual([
      'zielgruppe',
      'feedback',
      'pilotdauer'
    ])
    const deep = choose([
      ['zielgruppe', 'pilot'],
      ['pilotdauer', 'w1']
    ])
    expect(activeQuestions(release(), deep).active).toEqual(['zielgruppe', 'feedback', 'pilotdauer', 'verlaengerung'])
  })

  it('schaltet eine tiefere Ebene ab, wenn eine höhere wechselt, obwohl ihr eigener Entwurf noch passt', () => {
    const view = choose([
      ['zielgruppe', 'pilot'],
      ['pilotdauer', 'w1'],
      ['zielgruppe', 'all']
    ])
    expect(activeQuestions(release(), view).active).toEqual(['zielgruppe', 'feedback', 'starttag'])
  })

  it('leitet aus Freitext keine Auswahl ab, auch nicht bei gleichem Wortlaut wie eine Option', () => {
    for (const text of ['pilot', 'Pilotteam', 'all']) {
      const view = answerQuestion(release(), EMPTY_VIEW, 'zielgruppe', { text })
      expect(activeQuestions(release(), view).active).toEqual(['zielgruppe', 'feedback'])
    }
  })

  it('meldet ein fehlendes Ziel und eine fehlende Option, ohne zu werfen; die Frage bleibt inaktiv', () => {
    const broken = model({
      questions: [
        { id: 'a', options: [{ id: 'x' }] },
        { id: 'b', options: [{ id: 'x' }], when: { step: 'fehlt', equals: 'x' } },
        { id: 'c', options: [{ id: 'x' }], when: { step: 'a', equals: 'y' } },
        { id: 'd', options: [{ id: 'x' }], when: { step: 'b', equals: 'x' } }
      ]
    })
    expect(activeQuestions(broken, EMPTY_VIEW)).toEqual({
      active: ['a'],
      problems: [
        { questionId: 'b', reason: 'missing_question' },
        { questionId: 'c', reason: 'missing_option' }
      ]
    })
  })

  it('erkennt Zyklen und Selbstbezug und meldet sie als geschlossenen Grund', () => {
    const cycle = model({
      questions: [
        { id: 'a', options: [{ id: 'x' }], when: { step: 'b', equals: 'x' } },
        { id: 'b', options: [{ id: 'x' }], when: { step: 'a', equals: 'x' } },
        { id: 'c', options: [{ id: 'x' }], when: { step: 'c', equals: 'x' } },
        { id: 'd', options: [{ id: 'x' }] }
      ]
    })
    const result = activeQuestions(cycle, EMPTY_VIEW)
    expect(result.active).toEqual(['d'])
    expect(result.problems).toContainEqual({ questionId: 'c', reason: 'cycle' })
    expect(result.problems.filter((problem) => problem.reason === 'cycle').length).toBeGreaterThanOrEqual(2)
  })

  it('nimmt eine leere aktive Menge als gültiges Ergebnis', () => {
    const empty = model({ questions: [] })
    expect(activeQuestions(empty, EMPTY_VIEW)).toEqual({ active: [], problems: [] })
    expect(evaluatePath(empty, EMPTY_VIEW)).toMatchObject({
      active: [],
      progress: { done: 0, total: 0 },
      blocking: [],
      complete: true
    })
    const onlyConditional = model({
      questions: [{ id: 'b', options: [{ id: 'x' }], when: { step: 'a', equals: 'x' } }]
    })
    expect(activeQuestions(onlyConditional, EMPTY_VIEW).active).toEqual([])
  })

  it('sperrt den Abschluss, solange das Modell einen Fehler im Pfad hat', () => {
    const broken = model({ questions: [{ id: 'b', options: [{ id: 'x' }], when: { step: 'a', equals: 'x' } }] })
    expect(evaluatePath(broken, EMPTY_VIEW).complete).toBe(false)
  })
})
