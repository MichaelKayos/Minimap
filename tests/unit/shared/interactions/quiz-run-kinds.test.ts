// Ticket 39: Die neuen Aufgabenarten im Lauf aus 28. Antworten passen zur Art, leere Werte nehmen die Antwort zurück,
// Eingaben bleiben über Zurück, Übersicht und Neustart, verdeckte Aufgaben zählen nicht, und Lernmodus und
// Selbsttest bewerten dieselbe Antwort gleich. Lösungen erst nach der passenden Aktion.
import kinds from '@fixtures/agent-driven-interactions/quick/quiz-kinds.json'
import { describe, expect, it } from 'vitest'
import { readCheckpointView, EMPTY_VIEW } from '@src/shared/interactions/checkpoint'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import { quizModelOf, type QuizContent } from '@src/shared/interactions/quick/quiz-content'
import { applyQuizAction, type QuizAction, type QuizRunState } from '@src/shared/interactions/quiz-run'
import { quizRunView } from '@src/shared/interactions/quiz-run-view'
import { ok } from './interactions.testutil'

const content = ok(readCreateRequest(kinds.full)).content as QuizContent
const quiz = quizModelOf(content)!
const hinted = (id: string) => content.items.some((item) => item.id === id && item.hint !== undefined)

function play(actions: QuizAction[], state: QuizRunState = {}): QuizRunState {
  return actions.reduce((run, action) => {
    const next = applyQuizAction(quiz, run, action, hinted)
    if ('reason' in next) throw new Error(`${action.type}: ${next.reason} ${next.path ?? ''}`)
    return next.run
  }, state)
}
const view = (state: QuizRunState) => quizRunView(content, quiz, state)
const act = (state: QuizRunState, action: QuizAction) => applyQuizAction(quiz, state, action, hinted)

const right: QuizAction[] = [
  { type: 'answer', taskId: 'roles', value: { wait: 'mcp', show: 'frame', keep: 'store' } },
  { type: 'answer', taskId: 'flow', value: ['create', 'show', 'answer', 'ack'] },
  { type: 'answer', taskId: 'gaps', value: { tool: 'wait_for_response', state: 'Pending' } },
  { type: 'answer', taskId: 'images', value: true },
  { type: 'answer', taskId: 'figure', value: ['guest', 'frame'] }
]

describe('Antworten der neuen Arten', () => {
  it('nimmt nur Werte an, die zur Art passen', () => {
    const started = play([{ type: 'start', mode: 'test' }])
    const refused = [
      { taskId: 'roles', value: { wait: 'fehlt' } },
      { taskId: 'roles', value: { fremd: 'mcp' } },
      { taskId: 'roles', value: ['mcp'] },
      { taskId: 'flow', value: ['create', 'show'] },
      { taskId: 'flow', value: 'create' },
      { taskId: 'gaps', value: { fremd: 'x' } },
      { taskId: 'gaps', value: 'wait_for_response' },
      { taskId: 'figure', value: ['fehlt'] }
    ]
    for (const { taskId, value } of refused)
      expect(act(started, { type: 'answer', taskId, value } as QuizAction)).toMatchObject({ reason: 'invalid_input' })
  })

  it('nimmt mit leeren Werten die Antwort zurück, behält aber gefüllte Lücken einer Teilantwort', () => {
    const answered = play([{ type: 'start', mode: 'test' }, right[0]!, right[2]!])
    const cleared = play(
      [
        { type: 'answer', taskId: 'roles', value: {} },
        { type: 'answer', taskId: 'gaps', value: { tool: 'wait_for_response', state: '  ' } }
      ],
      answered
    )
    const tasks = view(cleared).attempt!.tasks
    expect(tasks.find((task) => task.taskId === 'roles')?.answer).toBeUndefined()
    expect(tasks.find((task) => task.taskId === 'gaps')?.answer).toEqual({ tool: 'wait_for_response' })
    expect(view(cleared).attempt!.missing).toEqual(['roles', 'flow', 'images'])
  })
})

describe('Eingaben bleiben erhalten', () => {
  it('über Zurück, Übersicht und einen gespeicherten Stand', () => {
    const answered = play([{ type: 'start', mode: 'test' }, ...right.slice(0, 3)])
    const moved = play(
      [
        { type: 'go', taskId: 'gaps' },
        { type: 'go', taskId: 'roles' },
        { type: 'review' },
        { type: 'go', taskId: 'flow' }
      ],
      answered
    )
    const stored = readCheckpointView({ ...EMPTY_VIEW, ...moved })
    const restored = view({ attempt: stored!.attempt! })
    expect(restored.attempt!.at).toBe('flow')
    expect(restored.attempt!.tasks.slice(0, 3).map((task) => task.answer)).toEqual([
      { wait: 'mcp', show: 'frame', keep: 'store' },
      ['create', 'show', 'answer', 'ack'],
      { tool: 'wait_for_response', state: 'Pending' }
    ])
  })
})

describe('Verdeckte Aufgaben', () => {
  it('zählen weder in Navigation noch Pflicht noch Nenner, ihre Antwort kehrt beim Rückwechsel zurück', () => {
    const answered = play([{ type: 'start', mode: 'test' }, ...right])
    expect(view(answered).attempt!.order).toContain('figure')
    const hidden = play([{ type: 'answer', taskId: 'images', value: false }], answered)
    expect(view(hidden).attempt!.order).toEqual(['roles', 'flow', 'gaps', 'images'])
    expect(act(hidden, { type: 'answer', taskId: 'figure', value: ['frame'] })).toMatchObject({ path: '/taskId' })
    const submitted = view(play([{ type: 'submit' }], hidden)).result!
    expect(submitted).toMatchObject({ score: 600, possible: 700 })
    expect(submitted.tasks.map((task) => task.taskId)).not.toContain('figure')
    const back = play([{ type: 'answer', taskId: 'images', value: true }], hidden)
    expect(view(back).attempt!.tasks.find((task) => task.taskId === 'figure')?.answer).toEqual(['guest', 'frame'])
  })
})

describe('Bewertung in beiden Modi', () => {
  const partialAnswers: QuizAction[] = [
    { type: 'answer', taskId: 'roles', value: { wait: 'mcp', show: 'store' } },
    { type: 'answer', taskId: 'flow', value: ['show', 'create', 'answer', 'ack'] },
    { type: 'answer', taskId: 'gaps', value: { tool: 'wait_for_response' } },
    { type: 'answer', taskId: 'images', value: true },
    { type: 'answer', taskId: 'figure', value: ['frame'] }
  ]

  it('gibt im Lernmodus nach „Prüfen“ dieselben Punkte wie im Selbsttest nach der Abgabe', () => {
    const ids = ['roles', 'flow', 'gaps', 'images', 'figure']
    const learned = play([
      { type: 'start', mode: 'learn' },
      ...partialAnswers.flatMap((action, index) => [action, { type: 'check', taskId: ids[index]! } as QuizAction])
    ])
    const checked = view(learned).attempt!.tasks.map((task) => [
      task.taskId,
      task.feedback?.status,
      task.feedback?.score
    ])
    const tested = view(play([{ type: 'start', mode: 'test' }, ...partialAnswers, { type: 'submit' }])).result!
    expect(tested.tasks.map((task) => [task.taskId, task.status, task.score])).toEqual(checked)
    expect(checked).toEqual([
      ['roles', 'partial', 100],
      ['flow', 'wrong', 0],
      ['gaps', 'partial', 100],
      ['images', 'correct', 100],
      ['figure', 'wrong', 0]
    ])
  })

  it('zeigt die Lösung jeder Art erst nach „Prüfen“ bzw. nach der Abgabe', () => {
    const before = view(play([{ type: 'start', mode: 'learn' }, ...partialAnswers]))
    expect(before.attempt!.tasks.every((task) => task.feedback === undefined)).toBe(true)
    const result = view(play([{ type: 'start', mode: 'test' }, ...partialAnswers, { type: 'submit' }])).result!
    expect(result.tasks.map((task) => task.solution)).toEqual([
      { wait: 'mcp', show: 'frame', keep: 'store' },
      ['create', 'show', 'answer', 'ack'],
      { tool: 'wait_for_response', state: 'pending' },
      true,
      ['frame', 'guest']
    ])
  })
})
