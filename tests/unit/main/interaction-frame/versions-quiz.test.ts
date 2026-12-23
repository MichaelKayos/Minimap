// Ticket 17: Frühere Versuche bleiben ihrer Fassung zugeordnet. Ein Teilupdate einer Quizaufgabe ergibt eine neue
// Fassung; der abgegebene Versuch trägt weiter die alte, die Wiederherstellung ebenso.
import fixture from '@fixtures/agent-driven-interactions/quick/quiz-pool.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema, type InteractionTool } from '@src/shared/interactions/mcp'
import type { QuizAction } from '@src/shared/interactions/quiz-run'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakePage } from '@tests/fakes/connection'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { memoryInteractionStore } from '@tests/fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: '/projekt', principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const page = fakePage(1)
const content = { ...fixture.example.content, pool: undefined, timeLimit: undefined }

async function opened() {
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
  await call('create_interaction', { requestKey: 'q-1', content })
  await frame.open(page, I1)
  const act = (action: QuizAction, version = 1) => frame.quiz(page, I1, { version, action })
  return { controller, frame, call, act }
}

describe('Versuche über Fassungen', () => {
  it('ordnet einen abgegebenen Versuch nach Teilupdate und Wiederherstellung weiter der alten Fassung zu', async () => {
    const { controller, frame, call, act } = await opened()
    const started = act({ type: 'start', mode: 'test' })
    if ('reason' in started) throw new Error(started.reason)
    for (const taskId of started.quizRun!.attempt!.order) {
      act({ type: 'answer', taskId, value: taskId === 'retry' ? 'again' : taskId === 'expert' ? '1' : false })
    }
    const submitted = act({ type: 'submit' })
    if ('reason' in submitted) throw new Error(submitted.reason)
    const attemptId = submitted.quizRun!.result!.attemptId
    const retry = content.items.find((item) => item.id === 'retry')!
    const updated = await call('update_interaction', {
      requestKey: 'q-2',
      interactionId: 'i1',
      baseVersion: 1,
      sections: [{ sectionId: 'retry', content: { ...retry, question: 'Wann erneut versuchen?' } }]
    })
    expect(updated).toMatchObject({ value: { version: 2 } })
    const kept = () => controller.viewOf(I1)?.quiz?.attempts.find((attempt) => attempt.attemptId === attemptId)
    expect(kept()).toMatchObject({ quizVersion: 1 })
    await frame.open(page, I1)
    expect(controller.restoreVersion(I1, 1, 2)).toMatchObject({ value: { version: 3 } })
    expect(controller.book().interactions['i1']).toMatchObject({ version: 3, restoredFrom: 1 })
    expect(kept()).toMatchObject({ quizVersion: 1 })
  })
})
