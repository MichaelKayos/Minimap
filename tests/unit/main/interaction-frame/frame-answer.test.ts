// Eine Seite, deren Option der Rahmen wählt (agent-driven-interactions/20, Studio-Stand zur Entscheidung): Ein
// Vorschlag des Gastes zählt dort nicht, nur `{ optionId }` aus dem Rahmen; gesendet wird wie sonst nach Bestätigung.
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
const id = interactionIdFrom('i1')!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const question = {
  id: 'stand',
  options: [
    { id: 'adopt', label: 'Übernehmen' },
    { id: 'discard', label: 'Verwerfen' }
  ]
}
const pick = (optionId: string) => ({ kind: 'selection' as const, questionId: 'stand', optionIds: [optionId] })

async function setup(answer: object = { answer: 'frame' }) {
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => id, newEventId: () => eventIdFrom('c1')! },
    memory.store
  )
  let instances = 0
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host: fakeBrowserHost(),
    newInstance: () => `g${++instances}`
  })
  const content = { type: 'custom', html: '<h1>Studio</h1>', question, ...answer }
  const input = { requestKey: 'k1', content }
  await controller.call(
    caller,
    v.parse(interactionRequestSchema, { tool: 'create_interaction', input }),
    new AbortController().signal
  )
  const opened = await frame.open(fakePage(1), id)
  if (!('tabId' in opened)) throw new Error('ohne Gast')
  return { controller, frame, tabId: opened.tabId }
}

describe('Antwort im Rahmen', () => {
  it('ignoriert den Vorschlag des Gastes und nimmt die Option aus dem Rahmen', async () => {
    const { frame, tabId, controller } = await setup()
    frame.propose(tabId, pick('adopt'))
    expect(frame.items(ENV)[0]).toMatchObject({ frameAnswer: true })
    expect(frame.items(ENV)[0]?.draft).toBeUndefined()
    expect(frame.select(fakePage(1), id, { version: 1, optionId: 'discard' })).toMatchObject({ draft: 'discard' })
    expect(frame.select(fakePage(1), id, { version: 1, optionId: 'anders' })).toMatchObject({ reason: 'invalid_input' })
    frame.propose(tabId, pick('adopt'))
    expect(frame.items(ENV)[0]?.draft).toBe('discard')
    const sent = frame.send(fakePage(1), id, {
      action: 'send',
      version: 1,
      eventId: eventIdFrom('s1')!,
      optionId: 'discard'
    })
    expect(sent).not.toHaveProperty('reason')
    expect(controller.book().interactions[id]).toMatchObject({ state: 'answered' })
  })

  it('eine gewöhnliche Seite wählt weiter nur ihr Gast', async () => {
    const { frame, tabId } = await setup({})
    expect(frame.items(ENV)[0]).not.toHaveProperty('frameAnswer')
    expect(frame.select(fakePage(1), id, { version: 1, optionId: 'adopt' })).toMatchObject({ reason: 'unsupported' })
    frame.propose(tabId, pick('adopt'))
    expect(frame.items(ENV)[0]?.draft).toBe('adopt')
  })
})
