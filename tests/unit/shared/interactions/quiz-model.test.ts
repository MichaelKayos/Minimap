// Quizregeln (agent-driven-interactions/27): versionierte Aufgaben, aus fremden Daten gelesen.
import { describe, expect, it } from 'vitest'
import { readQuiz } from '@src/shared/interactions/quiz-model'
import { freeText, multiple, number, quizOf, shortText, single, trueFalse } from './quiz.testutil'

const read = (tasks: unknown[], extra: Record<string, unknown> = {}) =>
  readQuiz({ quizId: 'agentenwissen', version: 1, tasks, ...extra })

describe('readQuiz', () => {
  it('liest alle sechs Grundtypen mit Fassung und stabilen IDs; Texte fallen weg', () => {
    const model = quizOf([single, trueFalse, multiple, shortText, number, freeText], { passPercent: 75 })
    expect(model).toMatchObject({ quizId: 'agentenwissen', version: 1, passPercent: 75 })
    expect(model.tasks.map((task) => task.kind)).toEqual([
      'single',
      'true_false',
      'multiple',
      'short_text',
      'number',
      'free_text'
    ])
    expect(model.tasks[0]).toEqual({
      id: 'warten',
      kind: 'single',
      points: 1,
      hintPenaltyPercent: 0,
      options: [{ id: 'frist' }, { id: 'abbruch' }, { id: 'fehler' }],
      correct: 'frist'
    })
  })

  it('weist eine Lösung ab, die keine Option der Aufgabe ist (negativer Fall des Kurzformats)', () => {
    expect(read([{ ...single, correct: 'missing' }])).toMatchObject({ reason: 'invalid_input' })
    expect(read([{ ...multiple, correct: ['a', 'missing'] }])).toMatchObject({ reason: 'invalid_input' })
  })

  it('weist doppelte Aufgaben, doppelte Optionen und doppelte Lösungen ab', () => {
    expect(read([single, { ...trueFalse, id: 'warten' }])).toMatchObject({ reason: 'invalid_input' })
    const twice = [
      { id: 'a', label: 'a' },
      { id: 'a', label: 'b' }
    ]
    expect(read([{ ...single, options: twice, correct: 'a' }])).toMatchObject({ reason: 'invalid_input' })
    expect(read([{ ...multiple, correct: ['a', 'a'] }])).toMatchObject({ reason: 'invalid_input' })
  })

  it('verlangt ganze Punkte, eine Fassung ab 1 und einen bekannten Typ', () => {
    expect(read([{ ...single, points: 1.5 }])).toEqual({ reason: 'invalid_input', path: '/tasks/0/points' })
    expect(read([{ ...single, points: 0 }])).toMatchObject({ reason: 'invalid_input' })
    expect(read([single], { version: 0 })).toEqual({ reason: 'invalid_input', path: '/version' })
    expect(read([{ ...single, kind: 'matching' }])).toMatchObject({ reason: 'invalid_input' })
  })

  it('verlangt bei Teilpunkten Gewichtung, Abzug, Rundung, Unter- und Obergrenze vorab', () => {
    const partial = { perCorrect: 1, perWrong: 1, rounding: 'down', minPercent: 0, maxPercent: 100 }
    expect('quiz' in read([{ ...multiple, partial }])).toBe(true)
    for (const key of Object.keys(partial)) {
      const missing = Object.fromEntries(Object.entries(partial).filter(([name]) => name !== key))
      expect(read([{ ...multiple, partial: missing }]), key).toMatchObject({ reason: 'invalid_input' })
    }
    expect(read([{ ...multiple, partial: { ...partial, minPercent: 60, maxPercent: 40 } }])).toMatchObject({
      reason: 'invalid_input'
    })
    expect(read([{ ...multiple, partial: { ...partial, rounding: 'banker' } }])).toMatchObject({
      reason: 'invalid_input'
    })
  })

  it('verlangt die Normalisierung von Kurztext ausdrücklich, mit gültiger Sprache', () => {
    const { normalize } = shortText
    for (const key of Object.keys(normalize)) {
      const missing = Object.fromEntries(Object.entries(normalize).filter(([name]) => name !== key))
      expect(read([{ ...shortText, normalize: missing }]), key).toMatchObject({ reason: 'invalid_input' })
    }
    expect(read([{ ...shortText, normalize: { ...normalize, locale: 'de_DE' } }])).toMatchObject({
      reason: 'invalid_input'
    })
  })

  it('liest Zahlen nur als Dezimaltext mit Punkt und höchstens sechs Nachkommastellen', () => {
    expect(read([{ ...number, value: 2.5 }])).toMatchObject({ reason: 'invalid_input' })
    expect(read([{ ...number, value: '2,5' }])).toMatchObject({ reason: 'invalid_input' })
    expect(read([{ ...number, tolerance: '-0.1' }])).toMatchObject({ reason: 'invalid_input' })
    expect(read([{ ...number, value: '1.1234567' }])).toMatchObject({ reason: 'invalid_input' })
    expect(read([{ ...number, decimalSeparator: 'any' }])).toMatchObject({ reason: 'invalid_input' })
  })

  it('weist Bedingungen auf fehlende Aufgaben, fehlende Optionen und Kreise mit Pfad ab', () => {
    expect(read([single, { ...trueFalse, when: { step: 'nirgends', equals: 'frist' } }])).toEqual({
      reason: 'invalid_input',
      path: '/tasks/1/when'
    })
    expect(read([single, { ...trueFalse, when: { step: 'warten', equals: 'nein' } }])).toMatchObject({
      reason: 'invalid_input'
    })
    const loop = [
      { ...single, when: { step: 'lokal', equals: 'true' } },
      { ...trueFalse, when: { step: 'warten', equals: 'frist' } }
    ]
    expect(read(loop)).toMatchObject({ reason: 'invalid_input' })
  })

  it('lässt Bedingungen nur auf Einzelwahl und Wahr/Falsch zu', () => {
    expect(read([multiple, { ...single, when: { step: 'pflicht', equals: 'a' } }])).toEqual({
      reason: 'invalid_input',
      path: '/tasks/1/when'
    })
    expect(read([shortText, { ...single, when: { step: 'kuerzel', equals: 'MCP' } }])).toMatchObject({
      reason: 'invalid_input'
    })
  })

  it('lässt ein Quiz ohne Aufgaben zu; die Bewertung meldet es', () => {
    expect(read([])).toMatchObject({ quiz: { tasks: [] } })
  })
})
