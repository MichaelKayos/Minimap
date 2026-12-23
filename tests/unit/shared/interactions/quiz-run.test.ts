// Ticket 28: Lernmodus und Selbsttest als reine Schritte. Lösungen erst nach der passenden Aktion, Eingaben bleiben
// über Markieren, Zurück und Übersicht, Pflichtfehler gehören zur Aufgabe, eine Wiederholung hat ihren eigenen
// Nenner und lässt den Erstversuch stehen.
import quizFixture from '@fixtures/agent-driven-interactions/quick/quiz.json'
import { describe, expect, it } from 'vitest'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import { quizModelOf, type QuizContent } from '@src/shared/interactions/quick/quiz-content'
import { applyQuizAction, type QuizAction, type QuizRunState } from '@src/shared/interactions/quiz-run'
import { quizRunView } from '@src/shared/interactions/quiz-run-view'
import { readCheckpointView, EMPTY_VIEW } from '@src/shared/interactions/checkpoint'
import { ok } from './interactions.testutil'

const content = ok(readCreateRequest({ requestKey: 'k1', content: quizFixture.full.content })).content as QuizContent
const quiz = quizModelOf(content)!
const hinted = (id: string) => content.items.some((item) => item.id === id && item.hint !== undefined)

/** Wendet Aktionen nacheinander an; jede muss gelingen. */
function play(actions: QuizAction[], state: QuizRunState = {}): QuizRunState {
  return actions.reduce((run, action) => {
    const next = applyQuizAction(quiz, run, action, hinted)
    if ('reason' in next) throw new Error(`${action.type}: ${next.reason} ${next.path ?? ''}`)
    return next.run
  }, state)
}
const view = (state: QuizRunState) => quizRunView(content, quiz, state)
const answers: QuizAction[] = [
  { type: 'answer', taskId: 'delivery', value: 'pending' },
  { type: 'answer', taskId: 'privacy', value: ['pick'] },
  { type: 'answer', taskId: 'local', value: true },
  { type: 'answer', taskId: 'status', value: '2' },
  { type: 'answer', taskId: 'protocol', value: 'mcp' },
  { type: 'answer', taskId: 'why', value: 'Keine Frage offen.' }
]

describe('Lernmodus', () => {
  it('zeigt den Hinweis erst nach „Hinweis“ und Lösung, Erklärung und Beleg erst nach „Prüfen“', () => {
    const started = play([{ type: 'start', mode: 'learn' }, answers[0]!])
    const before = view(started).attempt!.tasks[0]!
    expect(before).toEqual({ taskId: 'delivery', answer: 'pending' })
    expect(JSON.stringify(view(started))).not.toContain('Fristen')
    const hint = view(play([{ type: 'hint', taskId: 'delivery' }], started)).attempt!.tasks[0]!
    expect(hint.hint).toBe('Frage und Transport haben unterschiedliche Fristen.')
    expect(hint.feedback).toBeUndefined()
    const checked = view(play([{ type: 'check', taskId: 'delivery' }], started)).attempt!.tasks[0]!
    expect(checked.feedback).toEqual({
      taskId: 'delivery',
      status: 'correct',
      score: 100,
      possible: 100,
      answer: 'pending',
      solution: ['pending'],
      explanation: 'Ein abgelaufener Warteaufruf lässt die Entscheidung offen.',
      evidence: 'specs/vertrag.md, Kernwerkzeuge'
    })
  })

  it('legt eine geprüfte Antwort fest und verlangt vor „Prüfen“ eine Antwort an der Aufgabe', () => {
    const started = play([{ type: 'start', mode: 'learn' }])
    expect(applyQuizAction(quiz, started, { type: 'check', taskId: 'delivery' })).toEqual({
      reason: 'invalid_input',
      path: '/tasks/delivery',
      rule: 'required'
    })
    const checked = play([answers[0]!, { type: 'check', taskId: 'delivery' }], started)
    expect(applyQuizAction(quiz, checked, { type: 'answer', taskId: 'delivery', value: 'declined' })).toMatchObject({
      reason: 'conflict'
    })
    expect(applyQuizAction(quiz, checked, { type: 'submit' })).toEqual({
      reason: 'invalid_input',
      path: '/tasks/privacy',
      rule: 'required'
    })
  })
})

describe('Selbsttest', () => {
  it('hält Lösungen bis zur Abgabe zurück, auch für beantwortete Aufgaben, und bietet keinen Hinweis', () => {
    const answered = play([{ type: 'start', mode: 'test' }, ...answers])
    const shown = view(answered)
    expect(shown.attempt!.missing).toEqual([])
    expect(shown.attempt!.tasks.every((task) => task.feedback === undefined && task.hint === undefined)).toBe(true)
    expect(JSON.stringify(shown)).not.toMatch(/solution|explanation|evidence/)
    expect(applyQuizAction(quiz, answered, { type: 'hint', taskId: 'delivery' }, hinted)).toMatchObject({
      reason: 'conflict'
    })
    expect(applyQuizAction(quiz, answered, { type: 'check', taskId: 'delivery' })).toMatchObject({ reason: 'conflict' })
  })

  it('erhält Eingaben über Markieren, Zurück und Übersicht und nennt fehlende Antworten je Aufgabe', () => {
    const partly = play([
      { type: 'start', mode: 'test' },
      answers[0]!,
      { type: 'go', taskId: 'privacy' },
      { type: 'mark', taskId: 'privacy' },
      { type: 'go', taskId: 'delivery' },
      { type: 'review' }
    ])
    const shown = view(partly)
    expect(shown.stage).toBe('review')
    expect(shown.attempt).toMatchObject({
      marks: ['privacy'],
      missing: ['privacy', 'local', 'status', 'protocol', 'why']
    })
    expect(shown.attempt!.tasks[0]).toEqual({ taskId: 'delivery', answer: 'pending' })
    expect(applyQuizAction(quiz, partly, { type: 'submit' })).toEqual({
      reason: 'invalid_input',
      path: '/tasks/privacy',
      rule: 'required'
    })
    const back = view(play([{ type: 'go', taskId: 'privacy' }], partly))
    expect(back).toMatchObject({ stage: 'task', attempt: { at: 'privacy', review: false } })
  })

  it('weist eine Antwort ab, die nicht zur Aufgabe passt, und nimmt eine leere zurück', () => {
    const started = play([{ type: 'start', mode: 'test' }, answers[0]!])
    expect(applyQuizAction(quiz, started, { type: 'answer', taskId: 'delivery', value: 'unbekannt' })).toMatchObject({
      reason: 'invalid_input',
      path: '/value'
    })
    const cleared = play([{ type: 'answer', taskId: 'delivery', value: null }], started)
    expect(view(cleared).attempt!.tasks[0]).toEqual({ taskId: 'delivery' })
  })
})

describe('Auswertung und Fehlerwiederholung', () => {
  const submitted = () => play([{ type: 'start', mode: 'test' }, ...answers, { type: 'submit' }])

  it('zeigt nach der Abgabe Punkte, vorläufig bei offenem Freitext, mit Lösungen und den Fehlern', () => {
    const result = view(submitted())
    expect(result.stage).toBe('result')
    expect(result.result).toMatchObject({
      attemptId: 'try-1',
      mode: 'test',
      state: 'provisional',
      score: 500,
      possible: 700,
      pending: ['why'],
      failed: ['privacy']
    })
    expect(result.result!.tasks.find((task) => task.taskId === 'privacy')).toMatchObject({
      status: 'wrong',
      answer: ['pick'],
      solution: ['pick', 'comment']
    })
    expect(result.result!.tasks.find((task) => task.taskId === 'status')).toMatchObject({ solution: '2 Fragen' })
  })

  it('wiederholt nur die Fehler mit eigenem Nenner und lässt den Erstversuch stehen', () => {
    const retried = play([{ type: 'retry' }], submitted())
    const running = view(retried)
    expect(running.attempt).toMatchObject({ attemptId: 'try-2', mode: 'test', retryOf: 'try-1', order: ['privacy'] })
    const done = play([{ type: 'answer', taskId: 'privacy', value: ['pick', 'comment'] }, { type: 'submit' }], retried)
    const shown = view(done)
    expect(shown.result).toMatchObject({
      attemptId: 'try-2',
      retryOf: 'try-1',
      state: 'final',
      score: 100,
      possible: 100
    })
    expect(shown.history).toEqual([
      expect.objectContaining({ attemptId: 'try-1', score: 500, possible: 700 }),
      expect.objectContaining({ attemptId: 'try-2', retryOf: 'try-1', score: 100, possible: 100 })
    ])
    expect(view(play([{ type: 'restart' }], done)).stage).toBe('start')
  })

  it('übersteht das Speichern: Der Stand ist eine gültige Ansicht des Checkpoints', () => {
    const run = play([{ type: 'retry' }], submitted())
    expect(readCheckpointView({ ...EMPTY_VIEW, ...run })).toEqual({ ...EMPTY_VIEW, ...run })
  })

  it('beginnt nach einem neuen Schlüssel wieder am Start; die abgegebenen Versuche bleiben', () => {
    const running = play([{ type: 'start', mode: 'test' }, answers[0]!])
    const changed = { ...quiz, version: 3 }
    expect(quizRunView(content, changed, running).stage).toBe('start')
    expect(quizRunView(content, changed, submitted()).result!.tasks.every((task) => task.solution === undefined)).toBe(
      true
    )
  })
})
