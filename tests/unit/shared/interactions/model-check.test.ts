// Die Prüfung der Fachdaten vor der Veröffentlichung (agent-driven-interactions/12, vertrag.md „Beim Veröffentlichen
// unbekannte Ziele, Zyklen, unerreichbare Pflichtaufgaben, widersprüchliche Lösungen … ablehnen“): Regeln aus 26 und
// 27 als Befunde statt als erster Abweis.
import { describe, expect, it } from 'vitest'
import { checkContentModel, checkQuestionModel, checkQuiz } from '@src/shared/interactions/model-check'
import type { QuestionModel } from '@src/shared/interactions/question-model'

const question = (id: string, more: Partial<QuestionModel['questions'][number]> = {}) => ({
  id,
  options: [{ id: 'ja' }, { id: 'nein' }],
  required: true,
  ...more
})

describe('checkQuestionModel', () => {
  it('meldet nichts für ein Modell mit erreichbaren Fragen über mehrere Ebenen', () => {
    const model = {
      questions: [
        question('a'),
        question('b', { when: { step: 'a', equals: 'ja' } }),
        question('c', { when: { step: 'b', equals: 'nein' } })
      ]
    }
    expect(checkQuestionModel(model)).toEqual([])
  })

  it('meldet einen Kreis und dahinter liegende Pflichtfragen als unerreichbar', () => {
    const model = {
      questions: [
        question('a', { when: { step: 'b', equals: 'ja' } }),
        question('b', { when: { step: 'a', equals: 'ja' } }),
        question('c', { when: { step: 'b', equals: 'ja' } }),
        question('d', { when: { step: 'b', equals: 'ja' }, required: false })
      ]
    }
    const found = checkQuestionModel(model)
    expect(found.filter((finding) => finding.kind === 'cycle').length).toBeGreaterThan(0)
    expect(found).toContainEqual({ kind: 'unreachable_required', at: 'c' })
    // Eine freiwillige Frage hinter dem Kreis sperrt nicht.
    expect(found).not.toContainEqual({ kind: 'unreachable_required', at: 'd' })
  })

  it('meldet ungültige Sprünge zu fehlender Frage oder Option und die Pflichtfragen dahinter', () => {
    const model = {
      questions: [
        question('a'),
        question('b', { when: { step: 'fehlt', equals: 'ja' } }),
        question('c', { when: { step: 'a', equals: 'vielleicht' } }),
        question('d', { when: { step: 'b', equals: 'ja' } })
      ]
    }
    expect(checkQuestionModel(model)).toEqual([
      { kind: 'invalid_jump', at: 'b' },
      { kind: 'invalid_jump', at: 'c' },
      { kind: 'unreachable_required', at: 'd' }
    ])
  })

  it('meldet bei leerer Menge nichts', () => {
    expect(checkQuestionModel({ questions: [] })).toEqual([])
  })
})

const single = (id: string, more: object = {}) => ({
  id,
  kind: 'single',
  points: 2,
  options: [{ id: 'x' }, { id: 'y' }],
  correct: 'x',
  ...more
})

describe('checkQuiz', () => {
  it('meldet nichts für ein stimmiges Quiz', () => {
    expect(checkQuiz({ quizId: 'q', version: 1, passPercent: 50, tasks: [single('a')] })).toEqual([])
  })

  it('meldet Sprünge auf Aufgaben ohne Auswahl und deren Pflichtfolgen', () => {
    const quiz = {
      quizId: 'q',
      version: 1,
      tasks: [
        { id: 'frei', kind: 'free_text', points: 1 },
        single('b', { when: { step: 'frei', equals: 'x' } }),
        single('c', { when: { step: 'b', equals: 'x' } })
      ]
    }
    expect(checkQuiz(quiz)).toEqual([
      { kind: 'invalid_jump', at: 'b' },
      { kind: 'unreachable_required', at: 'c' }
    ])
  })

  it('meldet eine Schwelle ohne Aufgabe als widersprüchliche Bewertung, gedeckelte Teilpunkte nicht', () => {
    const capped = {
      id: 'm',
      kind: 'multiple',
      points: 4,
      options: [{ id: 'x' }, { id: 'y' }, { id: 'z' }],
      correct: ['x', 'y'],
      partial: { perCorrect: 1, perWrong: 1, rounding: 'down', minPercent: 0, maxPercent: 80 }
    }
    expect(checkQuiz({ quizId: 'q', version: 1, tasks: [capped] })).toEqual([])
    expect(checkQuiz({ quizId: 'q', version: 1, passPercent: 60, tasks: [] })).toEqual([
      { kind: 'contradictory_scoring' }
    ])
  })

  it('meldet eine falsche Form mit dem Feldpfad statt eines Wurfs', () => {
    expect(checkQuiz({ quizId: 'q', version: 1, tasks: [single('a', { correct: 'fehlt' })] })).toEqual([
      { kind: 'invalid_model', at: '/tasks/0' }
    ])
  })
})

describe('checkContentModel', () => {
  it('lässt einen Inhalt ohne Fachdaten aus und prüft Quiz und Fragepfade', () => {
    expect(checkContentModel({ type: 'custom', html: '<p>x</p>' })).toEqual({ skipped: 'not_applicable' })
    expect(checkContentModel({ quiz: { quizId: 'q', version: 1, passPercent: 50, tasks: [] } })).toEqual([
      { kind: 'contradictory_scoring' }
    ])
    expect(checkContentModel({ model: { questions: [question('a', { when: { step: 'a', equals: 'ja' } })] } })).toEqual(
      [{ kind: 'cycle', at: 'a' }]
    )
    expect(checkContentModel({ model: { questions: 'keine' } })).toEqual([{ kind: 'invalid_model', at: '/questions' }])
  })
})
