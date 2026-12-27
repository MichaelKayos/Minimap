// Ticket 29, Kriterium 1: Die Lesewege des Agenten gehen in der App durch `createLiveState` (Live-Felder von get_state,
// Ticket 18). Auch dort verlassen weder Antworten noch Punkte eines Quizversuchs den lokalen Lauf, solange der Nutzer
// nichts freigibt; selbst eine am Rahmen vorbei gesetzte Live-Freigabe trägt aus einem Quiz nichts hinaus.
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame, createLiveGrants } from '@src/main/interaction-frame'
import { createLiveState, createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema, type InteractionTool } from '@src/shared/interactions/mcp'
import type { QuizAction } from '@src/shared/interactions/quiz-run'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-21T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const page = fakePage(1)
/** Eine Antwort, die nur im lokalen Versuch stehen darf. */
const SECRET = 'Geheimnis-im-Freitext'

/** Rahmen und Agent wie in der App: der Agent liest über `createLiveState` mit denselben Live-Freigaben. */
async function submitted() {
  let events = 0
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    memory.store
  )
  const live = createLiveGrants()
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    live,
    newInstance: () => `g${++events}`
  })
  const agent = createLiveState({ controller, live, interactionOf: (id) => controller.book().interactions[id] })
  const call = (tool: InteractionTool, input: Record<string, unknown>) =>
    agent.call(caller, v.parse(interactionRequestSchema, { tool, input }), new AbortController().signal)
  await call('create_interaction', quiz.full)
  await frame.open(page, I1)
  const act = (action: QuizAction) => frame.quiz(page, I1, { version: 1, action })
  act({ type: 'start', mode: 'test' })
  act({ type: 'answer', taskId: 'delivery', value: 'pending' })
  act({ type: 'answer', taskId: 'privacy', value: ['pick', 'comment'] })
  act({ type: 'answer', taskId: 'local', value: true })
  act({ type: 'answer', taskId: 'status', value: '2' })
  act({ type: 'answer', taskId: 'protocol', value: 'MCP' })
  act({ type: 'answer', taskId: 'why', value: SECRET })
  expect(act({ type: 'submit' })).not.toHaveProperty('reason')
  /** Was der Agent über alle lesenden Werkzeuge sieht, durch `createLiveState`. */
  const agentSees = async () =>
    JSON.stringify([
      await call('get_state', { interactionId: 'i1' }),
      await call('get_response', { interactionId: 'i1', afterSequence: 0 }),
      await call('wait_for_response', { interactionId: 'i1', afterSequence: 0, waitMs: 0 }),
      await call('list_interactions', {})
    ])
  return { controller, frame, live, act, agentSees }
}

describe('Quizversuch hinter createLiveState', () => {
  it('lässt ohne Freigabe über keinen Leseweg Antworten oder Punkte hinaus', async () => {
    const { controller, frame, act, agentSees } = await submitted()
    expect(frame.items(ENV)[0]?.quizRun?.result).toHaveProperty('score')
    act({ type: 'retry' })
    act({ type: 'answer', taskId: 'status', value: '7' })
    const seen = await agentSees()
    expect(seen).not.toContain(SECRET)
    expect(seen).not.toMatch(/"live"|"score"|"possible"|"answers"|"attempt|try-|pick|MCP/)
    expect(controller.book().interactions[I1]?.events).toEqual([])
  })

  it('verweigert im Rahmen eine Live-Freigabe und gibt auch eine am Rahmen vorbei gesetzte nicht weiter', async () => {
    const { controller, frame, live, agentSees } = await submitted()
    expect(frame.release(page, I1, { version: 1, fields: ['optionId'] })).toEqual({
      reason: 'unsupported',
      path: '/fields'
    })
    // Eine Freigabe direkt an den Live-Freigaben, als hätte ein anderer Weg sie gesetzt.
    const interaction = controller.book().interactions[I1]!
    live.release(interaction, ['optionId', 'delivery', 'why'])
    expect(live.stateOf(interaction)).toBeUndefined()
    const seen = await agentSees()
    expect(seen).not.toContain(SECRET)
    expect(seen).not.toMatch(/"live"|"score"|"answers"|try-1|MCP/)
  })

  it('zeigt nach einer Freigabe von aggregate nur die Punkte, nie die Antworten', async () => {
    const { frame, agentSees } = await submitted()
    const choice = { scope: 'aggregate' as const }
    const shown = frame.quizSharePreview(page, I1, { version: 1, attemptId: 'try-1', choice })
    if ('reason' in shown) throw new Error(shown.reason)
    frame.quizShare(page, I1, { version: 1, attemptId: 'try-1', choice, eventId: eid('share-1'), ...shown })
    const seen = await agentSees()
    expect(seen).toContain('"score":6')
    expect(seen).not.toContain(SECRET)
    expect(seen).not.toMatch(/"live"|"answers"|pick|MCP/)
  })
})
