// requestKey über einen Neustart (vertrag.md, Einleitung): Derselbe Schlüssel mit denselben Nutzdaten
// ergibt nach dem Neustart dieselbe Interaktion, andere Nutzdaten `conflict`; nichts wird doppelt angelegt.
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from './harness'

const T0 = Date.parse('2026-12-17T10:00:00Z')
const caller = { environmentId: '/projekt', principal: 'claude', sessionId: sessionA, runId: 'run-1' }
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

function start(memory: ReturnType<typeof memoryInteractionStore>, id: string) {
  const newId = vi.fn(() => interactionIdFrom(id)!)
  const controller = createStoredController(
    { now: () => T0, newId, newEventId: () => eventIdFrom('e1')! },
    memory.store
  )
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { tool, newId }
}

describe('requestKey nach einem Neustart', () => {
  it('ergibt dieselbe Interaktion und mit anderen Nutzdaten conflict', async () => {
    const memory = memoryInteractionStore(() => T0)
    await start(memory, 'i1').tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    const again = start(memory, 'i2')
    expect(await again.tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })).toMatchObject({
      value: { interactionId: 'i1' }
    })
    expect(again.newId).not.toHaveBeenCalled()
    expect(
      await again.tool({ tool: 'create_interaction', input: { requestKey: 'k1', content, title: 'Anders' } })
    ).toEqual({ reason: 'conflict', path: '/requestKey' })
  })

  it('gilt auch für neue Fassungen', async () => {
    const memory = memoryInteractionStore(() => T0)
    const first = start(memory, 'i1')
    await first.tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    const update = { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content }
    await first.tool({ tool: 'update_interaction', input: update })
    await first.tool({
      tool: 'close_interaction',
      input: { requestKey: 'c1', interactionId: 'i1', revision: 2, reason: 'cancelled' }
    })
    const again = start(memory, 'i2')
    expect(await again.tool({ tool: 'update_interaction', input: update })).toMatchObject({ value: { version: 2 } })
    // Auch der erste Schlüssel gilt noch nach Fassung, Schließen und Neustart.
    expect(await again.tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })).toMatchObject({
      value: { interactionId: 'i1' }
    })
    expect(again.newId).not.toHaveBeenCalled()
  })

  it('die gemerkten Schlüssel erscheinen in keiner Antwort an den Agenten', async () => {
    const memory = memoryInteractionStore(() => T0)
    const { tool } = start(memory, 'i1')
    const created = await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    const state = await tool({ tool: 'get_state', input: { interactionId: 'i1' } })
    const listed = await tool({ tool: 'list_interactions', input: {} })
    for (const reply of [created, state, listed]) expect(JSON.stringify(reply)).not.toMatch(/requestKeys|fingerprint/)
  })
})

describe('get_capabilities', () => {
  it('nennt die Inhaltstypen, die dieser Controller umsetzt', async () => {
    const { tool } = start(
      memoryInteractionStore(() => T0),
      'i1'
    )
    expect(await tool({ tool: 'get_capabilities', input: {} })).toMatchObject({
      value: {
        purposes: ['decision', 'quiz', 'report'],
        contentTypes: [
          'custom',
          'choice',
          'compose',
          'budget',
          'scope',
          'sources',
          'matrix',
          'batch',
          'bug',
          'handoff',
          'style',
          'architecture',
          'quiz',
          'api',
          'grilling',
          'report',
          'database',
          'failure',
          'impact',
          'access',
          'adr',
          'component'
        ]
      }
    })
  })
})
