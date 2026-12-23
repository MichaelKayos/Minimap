// Ticket 29: Aus einem abgegebenen Versuch entsteht genau die freigegebene Nutzlast von `quiz_result`, sonst nichts.
import { describe, expect, it } from 'vitest'
import type { FinishedAttempt } from '@src/shared/interactions/quiz-attempt'
import { quizResultPayload, sharedResultOf } from '@src/shared/interactions/quiz-share'
import { readEvent } from '@src/shared/interactions/events'

const finished: FinishedAttempt = {
  attemptId: 'try-2',
  quizVersion: 3,
  keyFingerprint: 'abc',
  order: ['a', 'b', 'c'],
  hints: ['a'],
  answers: { a: 'yes', b: ['x', 'y'], c: '' },
  mode: 'test',
  score: {
    state: 'final',
    score: 250,
    possible: 400,
    verdict: 'failed',
    tasks: [
      { taskId: 'a', status: 'correct', score: 100, possible: 100 },
      { taskId: 'b', status: 'partial', score: 150, possible: 200 },
      { taskId: 'c', status: 'empty', score: 0, possible: 100 }
    ]
  }
}

const quiz = { quizId: 'agentenwissen' }

describe('Nutzlast eines geteilten Quizversuchs', () => {
  it('enthält bei aggregate nur Kennung, Fassung, Versuch und Punkte, ohne Antworten, Hinweise oder Lösungen', () => {
    expect(quizResultPayload(quiz, finished, { scope: 'aggregate' })).toEqual({
      quizId: 'agentenwissen',
      quizVersion: 3,
      attemptId: 'try-2',
      scope: 'aggregate',
      score: 2.5,
      possible: 4
    })
  })

  it('kennzeichnet ein vorläufiges Ergebnis bei offener Bewertung', () => {
    const provisional: FinishedAttempt = {
      ...finished,
      score: { state: 'provisional', score: 100, possible: 300, pending: ['c'], tasks: [] }
    }
    expect(quizResultPayload(quiz, provisional, { scope: 'aggregate' })).toEqual({
      quizId: 'agentenwissen',
      quizVersion: 3,
      attemptId: 'try-2',
      scope: 'aggregate',
      score: 1,
      possible: 3,
      provisional: true
    })
  })

  it('weist aggregate ohne bewertbare Aufgaben ab', () => {
    const none: FinishedAttempt = { ...finished, score: { state: 'no_scorable_tasks' } }
    expect(quizResultPayload(quiz, none, { scope: 'aggregate' })).toMatchObject({ reason: 'conflict', path: '/scope' })
  })

  it('enthält bei selected nur die bestätigten Aufgaben mit ihrer Antwort, ohne Punkte und Lösung', () => {
    expect(quizResultPayload(quiz, finished, { scope: 'selected', taskIds: ['b'] })).toEqual({
      quizId: 'agentenwissen',
      quizVersion: 3,
      attemptId: 'try-2',
      scope: 'selected',
      answers: [{ itemId: 'b', answer: ['x', 'y'] }]
    })
  })

  it('teilt eine Zuordnung neuer Aufgabenarten als Objekt und weist eine leere Zuordnung ab', () => {
    const matched: FinishedAttempt = {
      ...finished,
      answers: { ...finished.answers, a: { p1: 'o2', p2: 'o1' }, c: { p1: '' } }
    }
    expect(quizResultPayload(quiz, matched, { scope: 'selected', taskIds: ['a'] })).toMatchObject({
      answers: [{ itemId: 'a', answer: { p1: 'o2', p2: 'o1' } }]
    })
    expect(quizResultPayload(quiz, matched, { scope: 'selected', taskIds: ['c'] })).toMatchObject({ rule: 'required' })
  })

  it('weist leere, doppelte, fremde und unbeantwortete Aufgaben bei selected ab', () => {
    expect(quizResultPayload(quiz, finished, { scope: 'selected', taskIds: [] })).toMatchObject({
      reason: 'invalid_input',
      path: '/taskIds',
      rule: 'too_few'
    })
    expect(quizResultPayload(quiz, finished, { scope: 'selected', taskIds: ['a', 'a'] })).toMatchObject({
      path: '/taskIds/1',
      rule: 'unique_ids'
    })
    expect(quizResultPayload(quiz, finished, { scope: 'selected', taskIds: ['z'] })).toMatchObject({
      path: '/taskIds/0',
      rule: 'known_option'
    })
    expect(quizResultPayload(quiz, finished, { scope: 'selected', taskIds: ['a', 'c'] })).toMatchObject({
      path: '/taskIds/1',
      rule: 'required'
    })
  })

  it('findet das geteilte Ergebnis eines Versuchs in den Ereignissen', () => {
    const payload = { quizId: 'q', quizVersion: 1, attemptId: 'try-1', scope: 'aggregate', score: 1, possible: 1 }
    const event = readEvent({
      contract: 1,
      interactionId: 'i1',
      version: 1,
      sequence: 1,
      eventId: 'e1',
      kind: 'quiz_result',
      payload
    })
    if ('reason' in event) throw new Error(event.reason)
    expect(sharedResultOf([event], 'try-1')).toEqual(event)
    expect(sharedResultOf([event], 'try-2')).toBeUndefined()
  })
})
