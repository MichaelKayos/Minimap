// Ticket 23 (Q59): Angeheftete Favoriten sind unabhängig vom Status erreichbar; auch eine geschlossene Frage bleibt
// in der Liste, solange sie angeheftet ist. Die Liste öffnet dafür keinen Gast.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const ENV = '/projekt'
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const content = {
  type: 'choice',
  question: 'Welches Layout?',
  options: [
    { id: 'top', label: 'Oben' },
    { id: 'side', label: 'Seite' }
  ]
}

async function closedFrame(pinned: ReadonlySet<string>) {
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => interactionIdFrom('i1')!, newEventId: () => eventIdFrom('c1')! },
    memory.store
  )
  const host = fakeBrowserHost()
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host,
    newInstance: () => 'g1',
    pinned: (id) => pinned.has(id)
  })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
  const before = frame.items(ENV).length
  await tool({
    tool: 'close_interaction',
    input: { requestKey: 'c1', interactionId: 'i1', revision: 1, reason: 'cancelled' }
  })
  return { frame, host, before }
}

describe('Angeheftete Fragen im Rahmen (Ticket 23)', () => {
  it('eine geschlossene Frage fehlt in der Liste, solange sie nicht angeheftet ist', async () => {
    const { frame, before } = await closedFrame(new Set())
    expect(before).toBe(1)
    expect(frame.items(ENV)).toEqual([])
  })

  it('angeheftet bleibt sie mit ihrem Zustand in der Liste, ohne dass ein Gast öffnet', async () => {
    const { frame, host } = await closedFrame(new Set(['i1']))
    expect(frame.items(ENV)).toMatchObject([{ interactionId: 'i1', state: 'closed' }])
    expect(host.tabs()).toEqual([])
  })

  // Q69: Ein gespeichertes Werkzeug ist ein Baustein im App-Rahmen; es öffnet aus dem gespeicherten Stand, auch
  // wenn die Session längst geschlossen ist, ohne Gast und ohne Paket.
  it('ein angeheftetes Werkzeug öffnet geschlossen im Rahmen selbst, ohne Gast', async () => {
    const { frame, host } = await closedFrame(new Set(['i1']))
    expect(frame.items(ENV)).toMatchObject([{ interactionId: 'i1', state: 'closed', block: 'choice' }])
    expect(await frame.open(fakePage(1), interactionIdFrom('i1')!)).toEqual({ local: true })
    expect(host.tabs()).toEqual([])
  })
})
