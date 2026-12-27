// Ticket 32: Pool, Widerspruch und Neubewertung im Rahmen mit dem echten Controller über dem Speicher-Fake. Ein
// Versuch zieht aus dem Pool, ein Widerspruch geht nur nach gezeigter Lösung als `request` hinaus, ohne Antworten,
// und nach der Korrektur des Agenten lässt sich der Versuch neu bewerten, ohne dass ein geteiltes Ergebnis wechselt.
import fixture from '@fixtures/agent-driven-interactions/quick/quiz-pool.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import type { FrameItem } from '@src/shared/interactions/frame'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema, type InteractionTool } from '@src/shared/interactions/mcp'
import type { QuizAction } from '@src/shared/interactions/quiz-run'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: '/projekt', principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const page = fakePage(1)
const SECRET = 'Antwort-bleibt-lokal'

/** Ohne Pool und mit Freitext, damit eine eigene Antwort im Versuch steht. */
const content = {
  ...fixture.example.content,
  pool: undefined,
  timeLimit: undefined,
  items: [...fixture.example.content.items, { id: 'why', question: 'Warum?', kind: 'free_text' }]
}

async function opened(raw: Record<string, unknown> = content) {
  const memory = memoryInteractionStore(() => T0)
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    memory.store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  const call = (tool: InteractionTool, input: Record<string, unknown>) =>
    controller.call(caller, v.parse(interactionRequestSchema, { tool, input }), new AbortController().signal)
  await call('create_interaction', { requestKey: 'q-1', content: raw })
  await frame.open(page, I1)
  const act = (action: QuizAction, version = 1) => frame.quiz(page, I1, { version, action })
  return { controller, frame, call, act }
}

const runOf = (item: FrameItem | { reason: string }) => {
  if ('reason' in item) throw new Error(item.reason)
  return item.quizRun!
}

/** Beantwortet alle aktiven Aufgaben des laufenden Selbsttests und gibt ab. */
function finish(act: Awaited<ReturnType<typeof opened>>['act']) {
  const started = runOf(act({ type: 'start', mode: 'test' }))
  for (const taskId of started.attempt!.order) {
    const value = taskId === 'why' ? SECRET : taskId === 'retry' ? 'again' : taskId === 'expert' ? '1' : false
    act({ type: 'answer', taskId, value })
  }
  return runOf(act({ type: 'submit' }))
}

describe('Pool im Rahmen', () => {
  it('zieht je Versuch genau die angegebene Anzahl Gruppen aus dem eingeschränkten Pool', async () => {
    const { act } = await opened(fixture.example.content)
    const run = runOf(act({ type: 'start', mode: 'learn' }))
    const order = run.attempt!.order
    expect(order.every((id) => ['wait', 'retry', 'cursor', 'ack'].includes(id))).toBe(true)
    expect(order.filter((id) => id !== 'cursor')).toHaveLength(2)
  })
})

describe('Widerspruch im Rahmen', () => {
  it('geht erst nach gezeigter Lösung als request hinaus, mit Beleg und Fassung, ohne Antworten', async () => {
    const { frame, controller, act } = await opened()
    const objection = { version: 1, taskId: 'wait', about: 'evidence', comment: 'Abschnitt fehlt' } as const
    expect(frame.quizObjection(page, I1, { ...objection, eventId: eid('o1') })).toEqual({
      reason: 'conflict',
      path: '/taskId'
    })
    finish(act)
    const item = frame.quizObjection(page, I1, { ...objection, eventId: eid('o2') })
    expect(runOf(item).objections).toEqual([{ taskId: 'wait', quizVersion: 1, about: 'evidence', delivery: 'stored' }])
    const events = controller.book().interactions['i1']?.events ?? []
    expect(events.map((event) => event.kind)).toEqual(['request'])
    expect(events[0]?.payload).toMatchObject({
      action: 'quiz_objection',
      data: { quizVersion: 1, taskId: 'wait', evidence: 'specs/vertrag.md, Kernwerkzeuge' }
    })
    expect(JSON.stringify(events)).not.toContain(SECRET)
    expect(frame.quizObjection(page, I1, { ...objection, eventId: eid('o2') })).not.toHaveProperty('reason')
    expect(controller.book().interactions['i1']?.events).toHaveLength(1)
  })
})

describe('Neubewertung nach einer Korrektur', () => {
  it('bewertet den Versuch gegen die neue Fassung neu; das geteilte Ergebnis bleibt dasselbe', async () => {
    const { frame, controller, act, call } = await opened()
    const result = finish(act).result!
    const choice = { scope: 'aggregate' } as const
    const shown = frame.quizSharePreview(page, I1, { version: 1, attemptId: result.attemptId, choice })
    if ('reason' in shown) throw new Error(shown.reason)
    frame.quizShare(page, I1, { version: 1, attemptId: result.attemptId, choice, eventId: eid('s1'), ...shown })
    const items = content.items.map((item) => (item.id === 'retry' ? { ...item, correct: ['again'] } : item))
    await call('update_interaction', {
      requestKey: 'q-2',
      interactionId: 'i1',
      baseVersion: 1,
      content: { ...content, version: 2, items }
    })
    await frame.open(page, I1)
    const regraded = runOf(frame.quiz(page, I1, { version: 2, action: { type: 'regrade' } }))
    expect(regraded.stage).toBe('result')
    expect(regraded.result).toMatchObject({ original: { quizVersion: 1 } })
    expect(regraded.result?.tasks.find((task) => task.taskId === 'retry')).toMatchObject({
      status: 'correct',
      before: 'wrong'
    })
    const again = frame.quizSharePreview(page, I1, { version: 2, attemptId: result.attemptId, choice })
    expect(again).toEqual(shown)
    const shares = (controller.book().interactions['i1']?.events ?? []).filter((e) => e.kind === 'quiz_result')
    expect(shares).toHaveLength(1)
  })
})
