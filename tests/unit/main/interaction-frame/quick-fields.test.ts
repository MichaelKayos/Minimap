// Ticket 45: sources, bug und handoff über den echten Rahmen (`select`, lokale Entwürfe, Checkpoint, `send`). Ein
// Feld darf im Entwurf leer werden, gesendet wird nur der vollständige, gezeigte Entwurf; der Entwurf übersteht
// einen Wechsel und einen Neustart, und die Antwort trägt genau die Felder des Typs.
import bug from '@fixtures/agent-driven-interactions/quick/bug.json'
import handoff from '@fixtures/agent-driven-interactions/quick/handoff.json'
import sources from '@fixtures/agent-driven-interactions/quick/sources.json'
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
const window = fakePage(1)
const pick = (leafId: string, value: string | string[]) => ({ version: 1, leafId, value })
const send = (eventId: string, values: Record<string, string | string[]>) =>
  ({ action: 'send', version: 1, eventId: eid(eventId), values }) as const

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
  return { memory, controller, frame }
}

async function created(example: { requestKey: string; content: unknown }) {
  const app = start()
  const input = v.parse(interactionRequestSchema, { tool: 'create_interaction', input: example })
  await app.controller.call(caller, input, new AbortController().signal)
  return app
}

describe('sources, bug und handoff im App-Rahmen', () => {
  it('listet die Felder als Baustein ohne Werte und ohne Vorauswahl', async () => {
    for (const fixture of [sources, bug, handoff]) {
      const { frame } = await created(fixture.example)
      const [item] = frame.items(ENV)
      expect(item).toMatchObject({ block: fixture.example.content.type })
      expect(item?.compose?.map((leaf) => leaf.id)).toEqual(Object.keys(fixture.answer))
      expect(item).not.toHaveProperty('values')
    }
  })

  it('bug: lässt ein Feld leer werden, sendet aber erst den vollständigen, gezeigten Entwurf', async () => {
    const { frame, controller } = await created(bug.example)
    for (const [leafId, value] of Object.entries(bug.answer)) frame.select(window, I1, pick(leafId, value))
    expect(frame.select(window, I1, pick('steps', ''))).toMatchObject({ values: { steps: '' } })
    expect(frame.send(window, I1, send('s1', { ...bug.answer, steps: '' }))).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
    expect(frame.send(window, I1, send('s2', bug.answer))).toEqual({ reason: 'conflict', path: '/values' })
    frame.select(window, I1, pick('steps', bug.answer.steps))
    expect(frame.send(window, I1, send('s3', bug.answer))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events.map((event) => event.payload)).toEqual([bug.answer])
  })

  it('sources: weist eine fremde Quelle schon bei der Auswahl ab und sendet nur gewählte IDs', async () => {
    const { frame, controller } = await created(sources.example)
    expect(frame.select(window, I1, pick('sourceIds', ['secret']))).toEqual({ reason: 'invalid_input', path: '/value' })
    expect(frame.select(window, I1, pick('sourceIds', []))).toMatchObject({ values: { sourceIds: [] } })
    frame.select(window, I1, pick('sourceIds', sources.answer.sourceIds))
    expect(frame.send(window, I1, send('s1', sources.answer))).toMatchObject({ state: 'answered' })
    expect(controller.book().interactions['i1']?.events[0]?.payload).toEqual({ sourceIds: ['pilot', 'parser'] })
  })

  it('handoff: behält den Entwurf über Schließen und Neustart und sendet open als leeren Text', async () => {
    const first = await created(handoff.example)
    const { open: _open, ...filled } = handoff.answer
    for (const [leafId, value] of Object.entries(filled)) first.frame.select(window, I1, pick(leafId, value))
    await first.frame.close(window, I1)
    const again = start(first.memory, first.memory.restart())
    expect(again.frame.items(ENV)[0]).toMatchObject({ values: filled })
    expect(again.frame.send(window, I1, send('s1', filled))).toMatchObject({ state: 'answered' })
    expect(again.controller.book().interactions['i1']?.events[0]?.payload).toEqual(handoff.answer)
  })
})
