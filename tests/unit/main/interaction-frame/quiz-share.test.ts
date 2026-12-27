// Ticket 29: Ein Quizversuch verlässt den lokalen Lauf nur nach ausdrücklicher Freigabe, nur mit dem bestätigten
// Umfang und höchstens einmal. Geprüft mit dem echten Controller über dem Speicher-Fake und allen Lesewegen des Agenten.
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema, type InteractionTool } from '@src/shared/interactions/mcp'
import type { QuizAction } from '@src/shared/interactions/quiz-run'
import type { QuizShareChoice } from '@src/shared/interactions/quiz-share'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA, sessionB } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const signal = () => new AbortController().signal
/** Eine Antwort, die nur im lokalen Versuch stehen darf. */
const SECRET = 'Geheimnis-im-Freitext'

function frameOver(store: ReturnType<typeof memoryInteractionStore>['store']) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  return { controller, frame }
}

type Parts = ReturnType<typeof frameOver>
const page = fakePage(1)
const act = (frame: Parts['frame'], action: QuizAction) => frame.quiz(page, I1, { version: 1, action })

const call = (controller: Parts['controller'], tool: InteractionTool, input: Record<string, unknown>) =>
  controller.call(caller, v.parse(interactionRequestSchema, { tool, input }), signal())

/** Ein abgegebener Selbsttest über alle Aufgaben des vollständigen Beispiels. */
async function submitted() {
  const memory = memoryInteractionStore(() => T0)
  const parts = frameOver(memory.store)
  await call(parts.controller, 'create_interaction', quiz.full)
  await parts.frame.open(page, I1)
  act(parts.frame, { type: 'start', mode: 'test' })
  act(parts.frame, { type: 'answer', taskId: 'delivery', value: 'pending' })
  act(parts.frame, { type: 'answer', taskId: 'privacy', value: ['pick', 'comment'] })
  act(parts.frame, { type: 'answer', taskId: 'local', value: true })
  act(parts.frame, { type: 'answer', taskId: 'status', value: '2' })
  act(parts.frame, { type: 'answer', taskId: 'protocol', value: 'MCP' })
  act(parts.frame, { type: 'answer', taskId: 'why', value: SECRET })
  expect(act(parts.frame, { type: 'submit' })).not.toHaveProperty('reason')
  return { ...parts, memory }
}

/** Was der Agent über alle lesenden Werkzeuge von der Interaktion sieht. */
async function agentSees(controller: Parts['controller']): Promise<string> {
  const seen = [
    await call(controller, 'get_state', { interactionId: 'i1' }),
    await call(controller, 'get_response', { interactionId: 'i1', afterSequence: 0 }),
    await call(controller, 'wait_for_response', { interactionId: 'i1', afterSequence: 0, waitMs: 0 }),
    await call(controller, 'list_interactions', {}),
    controller.deliveries(ENV)
  ]
  return JSON.stringify(seen)
}

const preview = (frame: Parts['frame'], choice: QuizShareChoice) =>
  frame.quizSharePreview(page, I1, { version: 1, attemptId: 'try-1', choice })

function share(frame: Parts['frame'], choice: QuizShareChoice, eventId = 'share-1') {
  const shown = preview(frame, choice)
  if ('reason' in shown) throw new Error(shown.reason)
  return frame.quizShare(page, I1, { version: 1, attemptId: 'try-1', choice, eventId: eid(eventId), ...shown })
}

const eventsOf = (controller: Parts['controller']) => controller.book().interactions['i1']?.events ?? []

describe('Quizversuch kontrolliert teilen', () => {
  it('lässt ohne Freigabe weder Antworten noch Punkte hinaus, auch nicht über get_state oder nach einem Neustart', async () => {
    const { controller, frame, memory } = await submitted()
    act(frame, { type: 'retry' })
    act(frame, { type: 'answer', taskId: 'status', value: '7' })
    expect(eventsOf(controller)).toEqual([])
    const seen = await agentSees(controller)
    expect(seen).not.toContain(SECRET)
    expect(seen).not.toMatch(/"score"|"possible"|"answers"|"attempt|try-1|pick|MCP/)
    expect(seen).toContain('"sequence":0')
    frame.dispose()
    const again = frameOver(memory.store)
    expect(await agentSees(again.controller)).not.toMatch(new RegExp(`${SECRET}|"score"|try-1`))
    expect(again.controller.deliveries(ENV)).toEqual([])
  })

  it('folgt aus einem bestandenen Punktestand keine Freigabe', async () => {
    const memory = memoryInteractionStore(() => T0)
    const { controller, frame } = frameOver(memory.store)
    await call(controller, 'create_interaction', quiz.example)
    await frame.open(page, I1)
    act(frame, { type: 'start', mode: 'test' })
    act(frame, { type: 'answer', taskId: 'count', value: 'none' })
    act(frame, { type: 'submit' })
    expect(frame.items(ENV)[0]?.quizRun?.result).toMatchObject({ verdict: 'no_threshold', score: 100 })
    expect(eventsOf(controller)).toEqual([])
    expect(controller.deliveries(ENV)).toEqual([])
    expect(frame.items(ENV)[0]).not.toHaveProperty('quizShared')
  })

  it('sendet bei aggregate genau Kennung, Fassung, Versuch und Punkte an die gezeigte Session', async () => {
    const { controller, frame } = await submitted()
    expect(preview(frame, { scope: 'aggregate' })).toEqual({
      sessionId: sessionA,
      payload: {
        quizId: 'agentenwissen',
        quizVersion: 2,
        attemptId: 'try-1',
        scope: 'aggregate',
        score: 6,
        possible: 7,
        provisional: true
      }
    })
    expect(eventsOf(controller)).toEqual([])
    const item = share(frame, { scope: 'aggregate' })
    expect(item).toMatchObject({ quizShared: [{ attemptId: 'try-1', scope: 'aggregate', delivery: 'stored' }] })
    expect(eventsOf(controller)).toEqual([
      {
        contract: 1,
        interactionId: 'i1',
        version: 1,
        sequence: 1,
        eventId: 'share-1',
        kind: 'quiz_result',
        payload: {
          quizId: 'agentenwissen',
          quizVersion: 2,
          attemptId: 'try-1',
          scope: 'aggregate',
          score: 6,
          possible: 7,
          provisional: true
        }
      }
    ])
    expect(controller.deliveries(ENV)).toHaveLength(1)
    expect(await agentSees(controller)).not.toContain(SECRET)
  })

  it('sendet bei selected nur die bestätigten Aufgaben mit Antwort, ohne Lösung und ohne andere Aufgaben', async () => {
    const { controller, frame } = await submitted()
    share(frame, { scope: 'selected', taskIds: ['protocol', 'privacy'] })
    expect(eventsOf(controller)).toEqual([
      {
        contract: 1,
        interactionId: 'i1',
        version: 1,
        sequence: 1,
        eventId: 'share-1',
        kind: 'quiz_result',
        payload: {
          quizId: 'agentenwissen',
          quizVersion: 2,
          attemptId: 'try-1',
          scope: 'selected',
          answers: [
            { itemId: 'protocol', answer: 'MCP' },
            { itemId: 'privacy', answer: ['pick', 'comment'] }
          ]
        }
      }
    ])
    const sent = JSON.stringify(eventsOf(controller))
    expect(sent).not.toContain(SECRET)
    expect(sent).not.toMatch(/correct|accepted|Model Context Protocol|hint|explanation|evidence|delivery|score/)
  })

  it('nimmt eine andere als die gezeigte Nutzlast oder Session nicht an', async () => {
    const { controller, frame } = await submitted()
    const shown = preview(frame, { scope: 'aggregate' })
    if ('reason' in shown) throw new Error(shown.reason)
    const base = { version: 1, attemptId: 'try-1', choice: { scope: 'aggregate' as const }, eventId: eid('e1') }
    expect(frame.quizShare(page, I1, { ...base, ...shown, payload: { ...shown.payload, score: 7 } })).toMatchObject({
      reason: 'conflict',
      path: '/payload'
    })
    expect(frame.quizShare(page, I1, { ...base, ...shown, sessionId: sessionB })).toMatchObject({
      reason: 'conflict',
      path: '/sessionId'
    })
    expect(frame.quizShare(fakePage(2), I1, { ...base, ...shown })).toEqual({ reason: 'unauthorized' })
    expect(preview(frame, { scope: 'selected', taskIds: ['missing'] })).toMatchObject({ rule: 'known_option' })
    expect(
      frame.quizSharePreview(page, I1, { version: 1, attemptId: 'try-9', choice: { scope: 'aggregate' } })
    ).toEqual({ reason: 'conflict', path: '/attemptId' })
    expect(eventsOf(controller)).toEqual([])
  })

  it('teilt keinen laufenden Versuch', async () => {
    const { frame } = await submitted()
    act(frame, { type: 'retry' })
    const running = frame.quizSharePreview(page, I1, { version: 1, attemptId: 'try-2', choice: { scope: 'aggregate' } })
    expect(running).toEqual({ reason: 'conflict', path: '/attemptId' })
  })

  it('erzeugt bei Wiederholung, Abbruch und Neustart keine zusätzliche Abgabe', async () => {
    const { controller, frame, memory } = await submitted()
    // Abbruch nach der Vorschau: nichts gesendet.
    preview(frame, { scope: 'aggregate' })
    expect(eventsOf(controller)).toEqual([])
    // Speicher scheitert beim Bestätigen: kein Ereignis, der nächste Versuch mit derselben eventId gelingt einmal.
    memory.fail(true)
    expect(share(frame, { scope: 'aggregate' })).toMatchObject({ reason: 'unavailable' })
    memory.fail(false)
    expect(eventsOf(controller)).toEqual([])
    share(frame, { scope: 'aggregate' })
    share(frame, { scope: 'aggregate' })
    expect(eventsOf(controller)).toHaveLength(1)
    frame.dispose()
    // Nach einem Neustart kennt die Oberfläche die alte eventId nicht mehr.
    const again = frameOver(memory.store)
    await again.frame.open(page, I1)
    expect(again.frame.items(ENV)[0]).toMatchObject({ quizShared: [{ attemptId: 'try-1', scope: 'aggregate' }] })
    expect(share(again.frame, { scope: 'aggregate' }, 'share-2')).not.toHaveProperty('reason')
    expect(share(again.frame, { scope: 'selected', taskIds: ['protocol'] }, 'share-3')).toMatchObject({
      reason: 'conflict',
      path: '/attemptId'
    })
    expect(eventsOf(again.controller)).toHaveLength(1)
    expect(again.controller.deliveries(ENV)).toHaveLength(1)
  })

  it('lässt über Senden und Folgeaktion kein quiz_result entstehen', async () => {
    const { controller, frame } = await submitted()
    expect(frame.send(page, I1, { action: 'send', version: 1, eventId: eid('s1'), optionId: 'x' })).toHaveProperty(
      'reason'
    )
    const forged = { eventId: eid('s2'), version: 1, action: 'quiz_result', data: { score: 7 } }
    expect(frame.confirmRequest(page, I1, forged)).toMatchObject({ reason: 'conflict' })
    expect(eventsOf(controller)).toEqual([])
  })
})
