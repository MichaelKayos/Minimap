// Ticket 47: Die Stilauswahl über den echten App-Rahmen im Hauptprozess. Der Entwurf steht als Ganzes in `values`,
// sendet beim Setzen nichts, übersteht einen Neustart im Checkpoint und geht erst mit „Senden“ als Antwort hinaus.
import style from '@fixtures/agent-driven-interactions/quick/style.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import type { InteractionStore } from '@src/main/ports/interaction-store'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }

function start(memory = memoryInteractionStore(() => T0), store: InteractionStore = memory.store) {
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
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { memory, controller, frame, tool }
}

async function created() {
  const app = start()
  await app.tool({ tool: 'create_interaction', input: style.example })
  return app
}

describe('Stilauswahl im App-Rahmen', () => {
  it('listet Thema und Richtungen als Baustein style ohne Entwurf', async () => {
    const { frame } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'style', style: { subject: style.example.content.subject } })
    expect(item?.style?.directions.map((direction) => direction.id)).toEqual(['studio', 'journal', 'grid'])
    expect(item).not.toHaveProperty('values')
  })

  it('setzt den ganzen Entwurf ohne Ereignis und weist unpassende Werte ab', async () => {
    const { frame, controller } = await created()
    expect(frame.select(fakePage(1), I1, { version: 1, values: style.answer })).toMatchObject({
      values: style.answer
    })
    expect(frame.select(fakePage(1), I1, { version: 1, values: { ...style.answer, palette: 'red' } })).toEqual({
      reason: 'invalid_input',
      path: '/values'
    })
    expect(controller.book().interactions['i1']?.events).toEqual([])
  })

  it('behält den Entwurf über einen Neustart und sendet genau ihn als Antwort', async () => {
    const first = await created()
    first.frame.select(fakePage(1), I1, { version: 1, values: style.answer })
    await first.frame.close(fakePage(1), I1)
    const again = start(first.memory, first.memory.restart())
    expect(again.frame.items(ENV)[0]).toMatchObject({ values: style.answer })
    const send = { action: 'send', version: 1, eventId: eid('s1'), values: style.answer } as const
    expect(again.frame.send(fakePage(1), I1, send)).toMatchObject({
      state: 'answered',
      sent: { kind: 'answer', values: style.answer }
    })
    expect(again.controller.book().interactions['i1']?.events[0]?.payload).toEqual(style.answer)
  })
})
