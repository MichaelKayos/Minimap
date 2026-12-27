// Quizregeln (agent-driven-interactions/27): Gesamtergebnis, aktive Aufgaben, Hinweise, leere Antworten und Fassung.
import { describe, expect, it } from 'vitest'
import { readEvent } from '@src/shared/interactions/events'
import { activeTasks, POINT_SCALE, scoreAttempt } from '@src/shared/interactions/quiz-scoring'
import { attemptOf, freeText, multiple, number, quizOf, shortText, single, taskOf, trueFalse } from './quiz.testutil'

describe('Hinweise', () => {
  it('ziehen den festgelegten Anteil ab, nie unter 0', () => {
    const hinted = { ...single, points: 2, hintPenaltyPercent: 25 }
    expect(taskOf(hinted, 'frist', { hints: ['warten'] })).toEqual({ status: 'correct', score: 150, possible: 200 })
    expect(taskOf(hinted, 'abbruch', { hints: ['warten'] })).toMatchObject({ status: 'wrong', score: 0 })
  })

  it('kosten ohne festgelegten Abzug nichts', () => {
    expect(taskOf(single, 'frist', { hints: ['warten'] })).toMatchObject({ score: 100 })
  })

  it('wirken nach den Grenzen der Teilpunkte', () => {
    const partial = { perCorrect: 1, perWrong: 0, rounding: 'down', minPercent: 0, maxPercent: 80 }
    const task = { ...multiple, hintPenaltyPercent: 50, partial }
    expect(taskOf(task, ['a', 'b'], { hints: ['pflicht'] })).toMatchObject({ score: 60 })
  })
})

describe('Leere Antworten', () => {
  it('zählen bei jedem Typ 0 Punkte und bleiben im Nenner', () => {
    for (const [task, answer] of [
      [single, undefined],
      [trueFalse, undefined],
      [multiple, []],
      [shortText, '   '],
      [number, ''],
      [freeText, ' \n ']
    ] as const) {
      expect(taskOf(task, answer), task.id).toMatchObject({ status: 'empty', score: 0 })
    }
  })

  it('gehen bei Teilpunkten nicht unter 0 und brauchen keine manuelle Bewertung', () => {
    const partial = { perCorrect: 1, perWrong: 1, rounding: 'down', minPercent: 20, maxPercent: 100 }
    expect(taskOf({ ...multiple, partial }, [])).toMatchObject({ status: 'empty', score: 0 })
    expect(scoreAttemptOf([freeText], {})).toMatchObject({ state: 'final', score: 0, possible: 300 })
  })

  it('kosten keinen Hinweisabzug', () => {
    expect(taskOf({ ...single, hintPenaltyPercent: 50 }, undefined, { hints: ['warten'] })).toMatchObject({
      status: 'empty',
      score: 0
    })
  })

  it('gelten auch für Antworten in falscher Form', () => {
    expect(taskOf(single, ['frist'])).toMatchObject({ status: 'empty' })
    expect(taskOf(trueFalse, 'true')).toMatchObject({ status: 'empty' })
    expect(taskOf(multiple, 'a')).toMatchObject({ status: 'empty' })
    expect(taskOf(number, 2.5)).toMatchObject({ status: 'empty' })
  })
})

function scoreAttemptOf(tasks: unknown[], answers: Record<string, unknown>, grades?: unknown) {
  const model = quizOf(tasks, { passPercent: 50 })
  return scoreAttempt(model, attemptOf(model, answers), grades)
}

describe('Nur aktive Aufgaben zählen', () => {
  it('zählt nur Aufgaben aus der Folge des Versuchs, in deren Reihenfolge', () => {
    const model = quizOf([single, trueFalse, shortText])
    const attempt = attemptOf(model, { warten: 'frist', lokal: false }, { order: ['lokal', 'warten', 'fremd'] })
    expect(activeTasks(model, attempt)).toEqual(['lokal', 'warten'])
    expect(scoreAttempt(model, attempt)).toMatchObject({ score: 100, possible: 200 })
  })

  it('lässt Aufgaben eines inaktiven Zweigs samt Antwort weg', () => {
    const follow = { ...shortText, when: { step: 'warten', equals: 'abbruch' } }
    const model = quizOf([single, follow])
    const answers = { warten: 'frist', kuerzel: 'MCP' }
    expect(activeTasks(model, attemptOf(model, answers))).toEqual(['warten'])
    expect(scoreAttempt(model, attemptOf(model, answers))).toMatchObject({ score: 100, possible: 100 })
    const other = attemptOf(model, { ...answers, warten: 'abbruch' })
    expect(scoreAttempt(model, other)).toMatchObject({ score: 100, possible: 200 })
  })

  it('folgt Bedingungen auf Wahr/Falsch über die Optionen true und false', () => {
    const follow = { ...single, when: { step: 'lokal', equals: 'false' } }
    const model = quizOf([trueFalse, follow])
    expect(activeTasks(model, attemptOf(model, { lokal: true }))).toEqual(['lokal'])
    expect(activeTasks(model, attemptOf(model, { lokal: false }))).toEqual(['lokal', 'warten'])
  })

  it('öffnet keinen Zweig über eine Antwort in falscher Form', () => {
    const follow = { ...single, when: { step: 'lokal', equals: 'true' } }
    const model = quizOf([trueFalse, follow])
    expect(activeTasks(model, attemptOf(model, { lokal: 'true' }))).toEqual(['lokal'])
    const byChoice = quizOf([single, { ...trueFalse, when: { step: 'warten', equals: 'frist' } }])
    expect(activeTasks(byChoice, attemptOf(byChoice, { warten: ['frist'] }))).toEqual(['warten'])
  })
})

describe('Ergebniszustände', () => {
  it('meldet „keine bewertbaren Aufgaben“ bei leerem Nenner, nie ein Bestehen', () => {
    const empty = quizOf([], { passPercent: 0 })
    expect(scoreAttempt(empty, attemptOf(empty, {}))).toEqual({
      state: 'no_scorable_tasks',
      quizId: 'agentenwissen',
      quizVersion: 1,
      attemptId: 'versuch-1'
    })
    const inactive = quizOf([single, trueFalse], { passPercent: 0 })
    const none = attemptOf(inactive, {}, { order: [] })
    expect(scoreAttempt(inactive, none)).toMatchObject({ state: 'no_scorable_tasks' })
  })

  it('ist bei offener manueller Bewertung vorläufig, ohne Bestehensaussage', () => {
    const result = scoreAttemptOf([single, freeText], { warten: 'frist', begruendung: 'Frist' })
    expect(result).toEqual({
      state: 'provisional',
      quizId: 'agentenwissen',
      quizVersion: 1,
      attemptId: 'versuch-1',
      score: 100,
      possible: 400,
      pending: ['begruendung'],
      tasks: [
        { taskId: 'warten', status: 'correct', score: 100, possible: 100 },
        { taskId: 'begruendung', status: 'pending', score: 0, possible: 300 }
      ]
    })
    expect(result).not.toHaveProperty('verdict')
  })

  it('ist nach der manuellen Bewertung endgültig und sagt bestanden oder nicht', () => {
    const answers = { warten: 'frist', begruendung: 'Frist' }
    expect(scoreAttemptOf([single, freeText], answers, { begruendung: 150 })).toMatchObject({
      state: 'final',
      score: 250,
      possible: 400,
      verdict: 'passed',
      tasks: [{ status: 'correct' }, { taskId: 'begruendung', status: 'graded', score: 150 }]
    })
    expect(scoreAttemptOf([single, freeText], answers, { begruendung: 50 })).toMatchObject({ verdict: 'failed' })
  })

  it('sagt ohne Bestehensgrenze nur das Ergebnis', () => {
    const model = quizOf([single])
    expect(scoreAttempt(model, attemptOf(model, { warten: 'frist' }))).toMatchObject({
      state: 'final',
      verdict: 'no_threshold'
    })
  })

  it('besteht genau ab der Grenze, ganzzahlig gerechnet', () => {
    const model = quizOf([single, trueFalse, shortText], { passPercent: 67 })
    const two = attemptOf(model, { warten: 'frist', lokal: true })
    expect(scoreAttempt(model, two)).toMatchObject({ score: 200, possible: 300, verdict: 'failed' })
    const atLimit = quizOf([single, trueFalse, shortText], { passPercent: 66 })
    expect(scoreAttempt(atLimit, attemptOf(atLimit, { warten: 'frist', lokal: true }))).toMatchObject({
      verdict: 'passed'
    })
  })

  it('weist eine manuelle Bewertung über der Punktzahl oder in falscher Form mit Pfad ab', () => {
    const answers = { begruendung: 'Frist' }
    expect(scoreAttemptOf([freeText], answers, { begruendung: 301 })).toEqual({
      reason: 'invalid_input',
      path: '/begruendung'
    })
    expect(scoreAttemptOf([freeText], answers, { begruendung: 1.5 })).toMatchObject({ reason: 'invalid_input' })
    expect(scoreAttemptOf([freeText], answers, [])).toMatchObject({ reason: 'invalid_input' })
  })

  it('übergeht Bewertungen für fremde oder automatisch bewertete Aufgaben', () => {
    expect(scoreAttemptOf([single], { warten: 'abbruch' }, { warten: 100, fremd: 5 })).toMatchObject({
      score: 0,
      possible: 100
    })
  })

  it('liefert für ein endgültiges Ergebnis ein gültiges Ereignis quiz_result', () => {
    const partial = { perCorrect: 1, perWrong: 3, rounding: 'down', minPercent: 0, maxPercent: 100 }
    const result = scoreAttemptOf([{ ...multiple, partial, hintPenaltyPercent: 100 }], { pflicht: ['a', 'c'] })
    if ('reason' in result || result.state !== 'final') throw new Error('nicht endgültig')
    const { quizId, quizVersion, attemptId, score, possible } = result
    const event = readEvent({
      contract: 1,
      interactionId: 'quiz-1',
      version: 1,
      sequence: 1,
      eventId: 'e-1',
      kind: 'quiz_result',
      payload: { quizId, quizVersion, attemptId, scope: 'aggregate', score, possible }
    })
    expect(event).toMatchObject({ kind: 'quiz_result', payload: { score: 0, possible: 2 * POINT_SCALE } })
  })
})

describe('Fassung', () => {
  it('bewertet einen Versuch nur gegen die Fassung, an die er gebunden ist', () => {
    const first = quizOf([single])
    const attempt = attemptOf(first, { warten: 'frist' })
    const second = quizOf([{ ...single, correct: 'abbruch' }], { version: 2 })
    expect(scoreAttempt(second, attempt)).toEqual({ reason: 'conflict', path: '/quizVersion' })
    expect(scoreAttempt(first, attempt)).toMatchObject({ state: 'final', quizVersion: 1, score: 100 })
  })

  it('bindet einen Versuch auch an den Schlüssel: ein geänderter Schlüssel unter derselben Fassung bewertet ihn nicht neu', () => {
    const first = quizOf([single])
    const attempt = attemptOf(first, { warten: 'frist' })
    const before = scoreAttempt(first, attempt)
    const changedKey = quizOf([{ ...single, correct: 'abbruch' }])
    expect(changedKey.version).toBe(first.version)
    expect(scoreAttempt(changedKey, attempt)).toEqual({ reason: 'conflict', path: '/keyFingerprint' })
    expect(scoreAttempt(quizOf([{ ...single, points: 2 }]), attempt)).toEqual({
      reason: 'conflict',
      path: '/keyFingerprint'
    })
    expect(scoreAttempt(first, attempt)).toEqual(before)
  })

  it('lässt das Ergebnis eines abgeschlossenen Versuchs bei neuer Fassung unverändert', () => {
    const first = quizOf([single])
    const attempt = attemptOf(first, { warten: 'frist' })
    const before = scoreAttempt(first, attempt)
    const second = quizOf([{ ...single, correct: 'abbruch' }], { version: 2 })
    expect(scoreAttempt(second, attemptOf(second, { warten: 'abbruch' }, { attemptId: 'versuch-2' }))).toMatchObject({
      quizVersion: 2,
      score: 100
    })
    expect(scoreAttempt(first, attempt)).toEqual(before)
  })
})
