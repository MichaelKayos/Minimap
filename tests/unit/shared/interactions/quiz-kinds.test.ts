// Ticket 39: Zuordnung, Reihenfolge, Lückentext und Bildmarkierung im Modell aus 27. Dieselbe Bewertung wie die
// Grundtypen: exakt ohne Teilpunkte, mit Teilpunkten nach Gewichtung, Abzug, Rundung und Grenzen; leere und falsch
// geformte Antworten zählen 0 ohne Abzug und bleiben im Nenner. Verdeckte Aufgaben zählen nicht.
import { describe, expect, it } from 'vitest'
import { checkQuiz } from '@src/shared/interactions/model-check'
import { readQuiz } from '@src/shared/interactions/quiz-model'
import { scoreAttempt } from '@src/shared/interactions/quiz-scoring'
import { attemptOf, quizOf, scored, taskOf, trueFalse } from './quiz.testutil'

const partial = { perCorrect: 1, perWrong: 1, rounding: 'down', minPercent: 0, maxPercent: 100 }
const ids = (...list: string[]) => list.map((id) => ({ id }))

const matching = {
  id: 'zuordnung',
  kind: 'matching',
  points: 3,
  prompts: [
    { id: 'warten', match: 'mcp' },
    { id: 'zeigen', match: 'rahmen' },
    { id: 'merken', match: 'speicher' }
  ],
  options: ids('mcp', 'rahmen', 'speicher', 'terminal')
}

const ordering = {
  id: 'ablauf',
  kind: 'ordering',
  points: 4,
  items: ids('a', 'b', 'c', 'd'),
  correct: ['a', 'b', 'c', 'd']
}

const cloze = {
  id: 'luecken',
  kind: 'cloze',
  points: 2,
  gaps: [
    { id: 'werkzeug', accepted: ['wait_for_response'] },
    { id: 'zustand', accepted: ['pending', 'offen'] }
  ],
  normalize: { locale: 'de', case: 'ignore', whitespace: 'collapse', diacritics: 'exact' }
}

const hotspot = {
  id: 'schaubild',
  kind: 'hotspot',
  points: 2,
  regions: ids('host', 'gast', 'agent'),
  correct: ['host', 'gast']
}

describe('Zuordnung', () => {
  it('verlangt ohne Teilpunkte jede Zuordnung richtig, unabhängig von der Reihenfolge der Schlüssel', () => {
    const right = { warten: 'mcp', zeigen: 'rahmen', merken: 'speicher' }
    expect(taskOf(matching, right)).toEqual({ status: 'correct', score: 300, possible: 300 })
    expect(taskOf(matching, { merken: 'speicher', warten: 'mcp', zeigen: 'rahmen' })).toMatchObject({
      status: 'correct'
    })
    expect(taskOf(matching, { warten: 'mcp', zeigen: 'rahmen' })).toMatchObject({ status: 'wrong', score: 0 })
    expect(taskOf(matching, { ...right, merken: 'terminal' })).toMatchObject({ status: 'wrong', score: 0 })
  })

  it('gibt Teilpunkte je richtiger Zuordnung, Abzug nur für falsche, nicht für offene', () => {
    const task = { ...matching, partial }
    expect(taskOf(task, { warten: 'mcp', zeigen: 'rahmen' })).toEqual({ status: 'partial', score: 200, possible: 300 })
    expect(taskOf(task, { warten: 'mcp', zeigen: 'speicher' })).toEqual({ status: 'wrong', score: 0, possible: 300 })
    expect(taskOf(task, { warten: 'mcp', zeigen: 'rahmen', merken: 'terminal' })).toMatchObject({ score: 100 })
  })

  it('wertet leere und falsch geformte Antworten als leer', () => {
    for (const empty of [undefined, {}, [], 'mcp', { warten: '' }, { fremd: 'mcp' }])
      expect(taskOf(matching, empty)).toEqual({ status: 'empty', score: 0, possible: 300 })
  })
})

describe('Reihenfolge', () => {
  it('verlangt ohne Teilpunkte genau die Lösung', () => {
    expect(taskOf(ordering, ['a', 'b', 'c', 'd'])).toEqual({ status: 'correct', score: 400, possible: 400 })
    expect(taskOf(ordering, ['b', 'a', 'c', 'd'])).toMatchObject({ status: 'wrong', score: 0 })
  })

  it('gibt Teilpunkte je Eintrag an seinem Platz', () => {
    const task = { ...ordering, partial: { ...partial, perWrong: 0 } }
    expect(taskOf(task, ['b', 'a', 'c', 'd'])).toEqual({ status: 'partial', score: 200, possible: 400 })
    expect(taskOf(task, ['d', 'c', 'b', 'a'])).toEqual({ status: 'wrong', score: 0, possible: 400 })
    const rounded = { ...task, points: 1, items: ids('a', 'b', 'c'), correct: ['a', 'b', 'c'] }
    const round = (rounding: string) => taskOf({ ...rounded, partial: { ...task.partial, rounding } }, ['a', 'c', 'b'])
    expect([round('down').score, round('half_up').score, round('up').score]).toEqual([33, 33, 34])
  })

  it('wertet eine unvollständige, doppelte oder fremde Folge als leer', () => {
    for (const empty of [undefined, [], ['a', 'b', 'c'], ['a', 'a', 'b', 'c'], ['a', 'b', 'c', 'x'], 'abcd'])
      expect(taskOf(ordering, empty)).toEqual({ status: 'empty', score: 0, possible: 400 })
  })
})

describe('Lückentext', () => {
  it('vergleicht jede Lücke nach den Regeln der Aufgabe', () => {
    expect(taskOf(cloze, { werkzeug: ' WAIT_FOR_RESPONSE ', zustand: 'Offen' })).toEqual({
      status: 'correct',
      score: 200,
      possible: 200
    })
    expect(taskOf(cloze, { werkzeug: 'wait_for_response' })).toMatchObject({ status: 'wrong', score: 0 })
  })

  it('gibt Teilpunkte je richtiger Lücke; eine leere Lücke kostet keinen Abzug', () => {
    const task = { ...cloze, partial }
    expect(taskOf(task, { werkzeug: 'wait_for_response', zustand: '  ' })).toEqual({
      status: 'partial',
      score: 100,
      possible: 200
    })
    expect(taskOf(task, { werkzeug: 'wait_for_response', zustand: 'fertig' })).toMatchObject({ score: 0 })
  })

  it('wertet Antworten ohne gefüllte Lücke als leer', () => {
    for (const empty of [undefined, {}, { werkzeug: ' ' }, { fremd: 'x' }, ['wait_for_response'], 'pending'])
      expect(taskOf(cloze, empty)).toEqual({ status: 'empty', score: 0, possible: 200 })
  })
})

describe('Bildmarkierung', () => {
  it('bewertet die markierten Bereiche wie eine Mehrfachwahl', () => {
    expect(taskOf(hotspot, ['gast', 'host'])).toEqual({ status: 'correct', score: 200, possible: 200 })
    expect(taskOf(hotspot, ['host'])).toMatchObject({ status: 'wrong', score: 0 })
    expect(taskOf({ ...hotspot, partial }, ['host'])).toEqual({ status: 'partial', score: 100, possible: 200 })
    expect(taskOf({ ...hotspot, partial }, ['host', 'agent'])).toMatchObject({ status: 'wrong', score: 0 })
  })

  it('wertet keine Markierung als leer', () => {
    for (const empty of [undefined, [], 'host']) expect(taskOf(hotspot, empty)).toMatchObject({ status: 'empty' })
  })
})

describe('Neue Arten im Modell', () => {
  it('weist Lösungen außerhalb der Auswahl und unvollständige Folgen ab', () => {
    const bad = [
      { ...matching, prompts: [...matching.prompts.slice(0, 2), { id: 'merken', match: 'fehlt' }] },
      { ...ordering, correct: ['a', 'b', 'c'] },
      { ...ordering, correct: ['a', 'b', 'c', 'c'] },
      { ...hotspot, correct: ['fehlt'] },
      { ...cloze, gaps: [] }
    ]
    for (const task of bad)
      expect(readQuiz({ quizId: 'q', version: 1, tasks: [task] })).toMatchObject({ reason: 'invalid_input' })
  })

  it('meldet eine falsch geformte neue Aufgabe in der Veröffentlichungsprüfung als invalid_model', () => {
    expect(checkQuiz({ quizId: 'q', version: 1, tasks: [{ ...ordering, correct: ['a'] }] })).toEqual([
      { kind: 'invalid_model', at: '/tasks/0' }
    ])
    expect(checkQuiz({ quizId: 'q', version: 1, tasks: [matching, ordering, cloze, hotspot] })).toEqual([])
  })

  it('zählt eine verdeckte Aufgabe weder im Zähler noch im Nenner', () => {
    const gate = { ...trueFalse, id: 'tor' }
    const hidden = { ...ordering, when: { step: 'tor', equals: 'true' } }
    const model = quizOf([gate, hidden])
    const answers = { tor: false, ablauf: ['a', 'b', 'c', 'd'] }
    const result = scoreAttempt(model, attemptOf(model, answers))
    expect(result).toMatchObject({ state: 'final', score: 0, possible: 100 })
    expect(scoreAttempt(model, attemptOf(model, { ...answers, tor: true }))).toMatchObject({
      score: 500,
      possible: 500
    })
  })

  it('bewertet dieselbe Antwort immer gleich', () => {
    const answer = { warten: 'mcp', zeigen: 'rahmen' }
    const task = { ...matching, partial: { ...partial, rounding: 'half_up' } }
    expect(scored(task, answer)).toEqual(scored(task, { zeigen: 'rahmen', warten: 'mcp' }))
  })
})
