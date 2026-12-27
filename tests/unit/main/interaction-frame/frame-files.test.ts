// Ticket 10: Der Rahmen kopiert die freigegebenen Dateien vor dem Öffnen des Gastes für genau diese Instanz;
// schließt der Rahmen währenddessen, öffnet kein Gast, und die Kopien enden.
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakePage } from '@tests/fakes/connection'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { memoryInteractionStore } from '@tests/fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const ENV = '/projekt'
const id = interactionIdFrom('i1')!
const content = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  },
  files: [{ id: 'skizze', path: 'docs/skizze.png', purpose: 'Skizze zeigen' }]
}

async function setup(provide: (instance: string) => Promise<void>) {
  const controller = createStoredController(
    { now: () => 0, newId: () => id as InteractionId, newEventId: () => eventIdFrom('c1')! },
    memoryInteractionStore(() => 0).store
  )
  const host = fakeBrowserHost()
  const files = { provide: vi.fn((_interaction, instance: string) => provide(instance)), released: vi.fn() }
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host,
    files,
    newInstance: () => 'g1'
  })
  const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
  const request = v.parse(interactionRequestSchema, {
    tool: 'create_interaction',
    input: { requestKey: 'k1', content }
  })
  await controller.call(caller, request, new AbortController().signal)
  return { frame, host, files }
}

describe('Dateikopien beim Öffnen', () => {
  it('kopiert vor dem Öffnen für genau diese Instanz', async () => {
    const order: string[] = []
    const { frame, host, files } = await setup(async (instance) => void order.push(`kopiert ${instance}`))
    expect(await frame.open(fakePage(1), id)).toEqual({ tabId: 'g1' })
    expect(files.provide).toHaveBeenCalledWith(expect.objectContaining({ id }), 'g1')
    expect(order).toEqual(['kopiert g1'])
    expect(host.calls).toContain('open g1 isolated g1')
    expect(files.released).not.toHaveBeenCalled()
  })

  it('schließt der Rahmen während des Kopierens, öffnet kein Gast, und die Kopien enden', async () => {
    let finish!: () => void
    const { frame, host, files } = await setup(() => new Promise<void>((done) => (finish = done)))
    const opening = frame.open(fakePage(1), id)
    await vi.waitFor(() => expect(files.provide).toHaveBeenCalled())
    await frame.close(fakePage(1), id)
    finish()
    expect(await opening).toEqual({ reason: 'conflict' })
    expect(host.calls.filter((call) => call.startsWith('open'))).toEqual([])
    expect(files.released).toHaveBeenCalledWith('g1')
  })
})
