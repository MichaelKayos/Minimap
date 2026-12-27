// Ticket 32: Zeitgrenze mit zugänglicher Verlängerung, Widerspruch mit Beleg und Frageversion, nachvollziehbare
// Neubewertung nach einer Korrektur. Die Bewertung bei der Abgabe und die geteilte Nutzlast bleiben unverändert.
import fixture from '@fixtures/agent-driven-interactions/quick/quiz-pool.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quizModelOf, type QuizContent } from '@src/shared/interactions/quick/quiz-content'
import { objectionSubmission, quizObjectionsOf } from '@src/shared/interactions/quiz-objection'
import {
  applyQuizAction,
  type QuizAction,
  type QuizRunContext,
  type QuizRunState
} from '@src/shared/interactions/quiz-run'
import { quizRunView } from '@src/shared/interactions/quiz-run-view'
import { quizResultPayload } from '@src/shared/interactions/quiz-share'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from './interactions.testutil'

const raw = { ...fixture.example.content, pool: undefined }
const contentOf = (value: unknown) => ok(readCreateRequest({ requestKey: 'k1', content: value })).content as QuizContent
const content = contentOf(raw)
const quiz = quizModelOf(content)!
const MINUTE = 60_000

function play(actions: QuizAction[], context: QuizRunContext = {}, state: QuizRunState = {}, model = quiz) {
  return actions.reduce((run, action) => {
    const next = applyQuizAction(model, run, action, () => false, context)
    if ('reason' in next) throw new Error(`${action.type}: ${next.reason} ${next.path ?? ''}`)
    return next.run
  }, state)
}

const timed = (now: number): QuizRunContext => ({ now, timeLimit: { minutes: 10, extendMinutes: 5 } })

describe('Zeitgrenze im Selbsttest', () => {
  it('beginnt mit dem Start, endet nach der Grenze und lässt sich vor und nach Ablauf verlängern', () => {
    const started = play([{ type: 'start', mode: 'test' }], timed(T0))
    expect(started.attempt).toMatchObject({ startedAt: T0, extensions: 0 })
    expect(quizRunView(content, quiz, started, T0).attempt?.time).toEqual({
      deadline: T0 + 10 * MINUTE,
      extensions: 0,
      extendMinutes: 5,
      canExtend: true,
      expired: false
    })
    const late = timed(T0 + 10 * MINUTE)
    expect(applyQuizAction(quiz, started, { type: 'answer', taskId: 'wait', value: false }, () => false, late)).toEqual(
      {
        reason: 'expired',
        path: '/type'
      }
    )
    expect(quizRunView(content, quiz, started, T0 + 10 * MINUTE).attempt?.time?.expired).toBe(true)
    const extended = play([{ type: 'extend' }, { type: 'answer', taskId: 'wait', value: false }], late, started)
    expect(extended.attempt).toMatchObject({ extensions: 1, answers: { wait: false } })
  })

  it('gibt nach Ablauf auch mit fehlenden Antworten ab, ohne Antworten zu verlieren', () => {
    const started = play(
      [
        { type: 'start', mode: 'test' },
        { type: 'answer', taskId: 'wait', value: false }
      ],
      timed(T0)
    )
    expect(applyQuizAction(quiz, started, { type: 'submit' }, () => false, timed(T0 + MINUTE))).toMatchObject({
      reason: 'invalid_input',
      rule: 'required'
    })
    const submitted = play([{ type: 'submit' }], timed(T0 + 11 * MINUTE), started)
    expect(submitted.quiz?.attempts[0]?.answers).toEqual({ wait: false })
    expect(quizResultPayload(quiz, submitted.quiz!.attempts[0]!, { scope: 'aggregate' })).not.toHaveProperty(
      'startedAt'
    )
  })

  it('gilt nicht im Lernmodus und erlaubt höchstens zehn Verlängerungen', () => {
    expect(play([{ type: 'start', mode: 'learn' }], timed(T0)).attempt?.startedAt).toBeUndefined()
    const many = play(
      Array.from({ length: 10 }, () => ({ type: 'extend' }) as const),
      timed(T0),
      {
        ...play([{ type: 'start', mode: 'test' }], timed(T0))
      }
    )
    expect(quizRunView(content, quiz, many, T0).attempt?.time).toMatchObject({ extensions: 10, canExtend: false })
    expect(applyQuizAction(quiz, many, { type: 'extend' }, () => false, timed(T0))).toMatchObject({ rule: 'too_many' })
  })
})

/** Ein abgegebener Selbsttest der Fassung 1 mit einer falschen Antwort nach dem alten Schlüssel. */
const answered = play([
  { type: 'start', mode: 'test' },
  ...quiz.tasks
    .filter((task) => task.when === undefined)
    .map((task): QuizAction => {
      const value = task.kind === 'true_false' ? false : task.kind === 'single' ? 'again' : '1'
      return { type: 'answer', taskId: task.id, value }
    }),
  { type: 'submit' }
])
/** Die Korrektur: Fassung 2 nimmt „Erneut fragen“ als richtig und streicht die Aufgabe `expert`. */
const corrected = contentOf({
  ...raw,
  version: 2,
  items: raw.items
    .filter((item) => item.id !== 'expert')
    .map((item) => (item.id === 'retry' ? { ...item, correct: ['again'] } : item))
})
const quiz2 = quizModelOf(corrected)!

describe('Neubewertung nach einer Korrektur', () => {
  it('legt eine Neubewertung neben die Bewertung bei der Abgabe und zeigt den früheren Stand je Aufgabe', () => {
    const before = answered.quiz!.attempts[0]!
    const regraded = play([{ type: 'regrade' }], {}, answered, quiz2)
    const after = regraded.quiz!.attempts[0]!
    expect(after.score).toEqual(before.score)
    expect(after.regrades).toHaveLength(1)
    expect(after.regrades?.[0]).toMatchObject({ quizVersion: 2 })
    const result = quizRunView(corrected, quiz2, regraded).result!
    expect(result.original).toMatchObject({ quizVersion: 1, state: before.score.state })
    expect(result.tasks.find((task) => task.taskId === 'retry')).toMatchObject({
      status: 'correct',
      before: 'wrong',
      solution: ['again']
    })
    expect(result.tasks.some((task) => task.taskId === 'expert')).toBe(false)
    expect(quizRunView(corrected, quiz2, regraded).history[0]?.regradedTo).toBe(2)
  })

  it('bewertet je Schlüssel höchstens einmal neu und nie gegen den eigenen', () => {
    expect(applyQuizAction(quiz, answered, { type: 'regrade' })).toEqual({ reason: 'conflict', path: '/type' })
    expect(quizRunView(corrected, quiz2, answered).result?.regradable).toBe(true)
    const regraded = play([{ type: 'regrade' }], {}, answered, quiz2)
    expect(quizRunView(corrected, quiz2, regraded).result?.regradable).toBeUndefined()
    expect(applyQuizAction(quiz2, regraded, { type: 'regrade' })).toEqual({ reason: 'conflict', path: '/type' })
  })

  it('teilt weiterhin die Bewertung bei der Abgabe: dieselbe Nutzlast vor und nach der Neubewertung', () => {
    const regraded = play([{ type: 'regrade' }], {}, answered, quiz2)
    const choice = { scope: 'aggregate' } as const
    expect(quizResultPayload(quiz2, regraded.quiz!.attempts[0]!, choice)).toEqual(
      quizResultPayload(quiz, answered.quiz!.attempts[0]!, choice)
    )
  })
})

describe('Widerspruch', () => {
  const interaction = openInteraction(iid('i32'), owner, ok(readCreateRequest({ requestKey: 'k1', content: raw })))
  const read = { content, quiz }
  const input = {
    version: 1,
    eventId: eid('o1'),
    taskId: 'wait',
    about: 'evidence',
    comment: 'Der Abschnitt fehlt.'
  } as const

  it('verweist auf Quiz, Fassung, Aufgabe und Beleg und trägt nie Antwort oder Punkte', () => {
    const raw = objectionSubmission(interaction, read, () => true, input)
    expect(raw).toEqual({
      submission: {
        eventId: 'o1',
        version: 1,
        kind: 'request',
        payload: {
          action: 'quiz_objection',
          data: {
            quizId: 'zustellung',
            quizVersion: 1,
            taskId: 'wait',
            about: 'evidence',
            evidence: 'specs/vertrag.md, Kernwerkzeuge',
            comment: 'Der Abschnitt fehlt.'
          }
        }
      }
    })
    if (!('submission' in raw)) throw new Error('abgewiesen')
    const sent = ok(submitResponse(interaction, raw.submission, T0))
    expect(sent.interaction.state).toBe('published')
    expect(quizObjectionsOf(sent.interaction)).toEqual([
      { taskId: 'wait', quizVersion: 1, about: 'evidence', delivery: 'stored' }
    ])
  })

  it('verlangt eine gezeigte Lösung und einen genannten Beleg', () => {
    expect(objectionSubmission(interaction, read, () => false, input)).toEqual({ reason: 'conflict', path: '/taskId' })
    expect(objectionSubmission(interaction, read, () => true, { ...input, taskId: 'ack' })).toMatchObject({
      reason: 'invalid_input',
      path: '/about'
    })
    expect(objectionSubmission(interaction, read, () => true, { ...input, taskId: 'nope' })).toMatchObject({
      path: '/taskId'
    })
  })
})
