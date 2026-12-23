// Ticket 07: Die Liste „Entscheidungen“ filtert nach Zeitraum; jede Frage im Rahmen trägt die Zeit ihrer letzten
// gespeicherten Änderung, auch nach einem Neustart (aus dem Speicher), und einen unbestätigten Zustellauftrag.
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

const T0 = Date.parse('2026-12-17T10:00:00Z')
const ENV = '/projekt'
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const content = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
}

function frameOver(memory: ReturnType<typeof memoryInteractionStore>, now: () => number) {
  const controller = createStoredController(
    { now, newId: () => interactionIdFrom('i1')!, newEventId: () => eventIdFrom('c1')! },
    memory.store
  )
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host: fakeBrowserHost(),
    newInstance: () => 'g1',
    now
  })
  return { controller, frame }
}

describe('Zeit der letzten Änderung im Rahmen', () => {
  it('nennt die Anlage und rückt mit einer Antwort vor', async () => {
    let now = T0
    const memory = memoryInteractionStore(() => now)
    const { controller, frame } = frameOver(memory, () => now)
    const input = { requestKey: 'k1', content }
    await controller.call(
      caller,
      v.parse(interactionRequestSchema, { tool: 'create_interaction', input }),
      new AbortController().signal
    )
    expect(frame.items(ENV)[0]?.changedAt).toBe(T0)
    now = T0 + 60_000
    // Senden darf nur das Fenster, das die Frage zuletzt geöffnet hat.
    await frame.open(fakePage(1), interactionIdFrom('i1')!)
    const sent = frame.send(fakePage(1), interactionIdFrom('i1')!, {
      action: 'decline',
      version: 1,
      eventId: eventIdFrom('e1')!
    })
    expect(sent).toHaveProperty('state')
    expect(frame.items(ENV)[0]?.changedAt).toBe(T0 + 60_000)
    // Der Auftrag der Ablehnung ist noch unbestätigt: „Zustellung ausstehend“ (Ticket 07 mit 08).
    expect(frame.items(ENV)[0]?.pendingDelivery).toBe('outstanding')
  })

  it('liest die Zeit nach einem Neustart aus dem Speicher', async () => {
    const memory = memoryInteractionStore(() => T0)
    const first = frameOver(memory, () => T0)
    await first.controller.call(
      caller,
      v.parse(interactionRequestSchema, { tool: 'create_interaction', input: { requestKey: 'k1', content } }),
      new AbortController().signal
    )
    const later = frameOver(memory, () => T0 + 3_600_000)
    expect(later.frame.items(ENV)[0]?.changedAt).toBe(T0)
  })
})
