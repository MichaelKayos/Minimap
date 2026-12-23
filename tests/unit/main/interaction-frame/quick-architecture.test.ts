// Ticket 50: Der Bericht architecture im App-Rahmen. Der Rahmen listet ihn mit Baustein und Modell, öffnet ihn ohne
// Gast und nimmt weder Auswahl noch Senden, Ablehnen oder eigene Antwort an: Betrachten erzeugt kein Ereignis.
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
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

async function created() {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    memoryInteractionStore(() => T0).store
  )
  const host = fakeBrowserHost()
  const packages = fakeInteractionPackages()
  const frame = createInteractionFrame({ controller, host, packages, newInstance: () => `g${++events}` })
  const content = { type: 'architecture', ...c4.model }
  const input = { requestKey: 'k1', content }
  await controller.call(
    caller,
    v.parse(interactionRequestSchema, { tool: 'create_interaction', input }),
    new AbortController().signal
  )
  return { controller, frame, host, packages }
}

describe('Bericht architecture im App-Rahmen', () => {
  it('listet den Bericht mit Baustein und Modell und öffnet ihn ohne Gast', async () => {
    const { frame, host, packages } = await created()
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'architecture', purpose: 'report', state: 'published' })
    expect(item?.architecture?.views).toHaveLength(7)
    expect(await frame.open(fakePage(1), I1)).toEqual({ local: true })
    expect(host.calls.filter((call) => call.startsWith('open'))).toEqual([])
    expect(packages.calls).toEqual([])
  })

  it('nimmt keine Auswahl und keine Aktion an und erzeugt kein Ereignis', async () => {
    const { frame, controller } = await created()
    await frame.open(fakePage(1), I1)
    expect(frame.select(fakePage(1), I1, { version: 1, optionId: 'context' })).toHaveProperty('reason')
    for (const [index, action] of (['send', 'decline', 'own'] as const).entries()) {
      const sent = await frame.send(fakePage(1), I1, {
        action,
        version: 1,
        eventId: eid(`s${index}`),
        ...(action === 'own' && { text: 'Bitte Container zeigen' })
      })
      expect(sent, action).toHaveProperty('reason')
    }
    expect(controller.book().interactions['i1']?.events).toEqual([])
    expect(controller.deliveries(ENV)).toEqual([])
  })
})
