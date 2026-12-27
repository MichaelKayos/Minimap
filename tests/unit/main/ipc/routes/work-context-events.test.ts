import { describe, expect, it } from 'vitest'
import { workContextEvents } from '@src/shared/contract/work-context-events'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage, wid } from '@tests/fakes/connection'
import { routeWorkContextEvents, type BoardFeed } from '@src/main/ipc/routes/work-context-events'
import type { BoardFacts } from '@src/main/work-contexts'
import type { NativeObserver } from '@src/main/sessions/native-observer'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { absolutePath } from '@src/shared/brands'
import { routeHarness } from '@tests/support/route-harness'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { snapshot, ticket } from '../../../builders'

/** Ein Ordner ohne Repository. */
const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const page = (id: number): Page => fakePage(id)
const session = '6a1f0b52-35a1-4d5e-9a3b-2f4f0b0c1a09'

/** Ein Board, dessen Stand der Test setzt und dessen Änderungen er auslöst. */
function fakeBoard(current: BoardFacts) {
  const listeners: ((environment: never, board: BoardFacts) => void)[] = []
  const feed: BoardFeed = {
    snapshot: async () => current,
    onSnapshot: (listener) => {
      listeners.push(listener)
      return { dispose: () => listeners.splice(listeners.indexOf(listener), 1) }
    }
  }
  const change = (board: BoardFacts) => {
    for (const listener of listeners) listener(absolutePath('/projekt/a') as never, board)
  }
  return { feed, change }
}
const T1 = '.scratch/alpha/issues/01-ticket.md'

function harness(board?: BoardFeed) {
  const contexts = createWorkContexts(memoryWorkContextStore(), files)
  const sent: { page: number; channel: string; value: unknown }[] = []
  const observers: NativeObserver[] = []
  const environmentPages = () =>
    [1].map((id) => ({
      page: {
        ...fakePage(id),
        send: (channel: string, value: unknown) => sent.push({ page: id, channel, value })
      }
    }))
  const route = routeHarness<Page>((router) =>
    routeWorkContextEvents(
      router,
      contexts,
      {
        environmentOf: (sender: Pick<Page, 'id'>) =>
          sender.id === wid(1) ? { name: 'x', path: '/projekt/a' } : undefined,
        environmentPages
      } as unknown as Parameters<typeof routeWorkContextEvents>[2],
      {
        observe: (observer) => {
          observers.push(observer)
          return { dispose: () => observers.splice(observers.indexOf(observer), 1) }
        }
      },
      board
    )
  )
  const hear = (event: object) => {
    for (const observer of observers)
      observer({ environment: absolutePath('/projekt/a'), cwd: absolutePath('/projekt/a') }, event as NativeEvent)
  }
  return Object.assign(route, { sent, contexts, hear })
}

async function seeded(board?: BoardFeed) {
  const route = harness(board)
  const made = await route.contexts.as({ kind: 'user' }).create('/projekt/a', {
    operationId: crypto.randomUUID(),
    title: 'Stand',
    entries: [],
    provenance: { origin: 'user' },
    template: 'feature'
  })
  if (!('value' in made)) throw new Error('nicht angelegt')
  const id = made.value.id
  await route.contexts.attachSession(
    '/projekt/a',
    id,
    { sessionId: session, providerId: 'codex', accountId: 'konto' },
    undefined,
    true
  )
  // Die Bindung selbst ist ein Fakt (62.1); die Fälle hier beginnen nach ihr.
  await route.contexts.settled()
  route.sent.splice(0)
  return { route, id }
}

const passed = {
  kind: 'tool',
  sessionId: session,
  runId: 'r1',
  sequence: 2,
  tool: {
    actionId: 'a1',
    action: 'command',
    target: 'npm test',
    status: 'completed',
    exitCode: 0,
    provenance: 'observed'
  }
}

describe('Route der technischen Ereignisse (M15, Ticket 62)', () => {
  it('hört native Sessions mit und meldet Fakt und neue Revision allen Fenstern der Umgebung', async () => {
    const { route, id } = await seeded()
    route.hear(passed)
    await route.contexts.settled()
    expect(route.sent).toEqual([
      { page: 1, channel: 'work-context-events.changed', value: { id, at: expect.any(Number) } },
      { page: 1, channel: 'work-contexts.changed', value: { id, revision: 2 } }
    ])
    expect(await route.call(workContextEvents.facts, { id }, page(1))).toMatchObject({
      value: {
        facts: [
          { kind: 'session', source: 'minimap', state: 'recorded' },
          { kind: 'test', outcome: 'passed', state: 'applied', revision: 2 }
        ],
        decisions: []
      }
    })
    expect(await route.call(workContextEvents.facts, { id }, page(2))).toEqual({ reason: 'no-environment' })
  })

  it('setzt mit Übernahme fort und meldet den geänderten Zustand', async () => {
    const { route, id } = await seeded()
    await route.contexts.setState('/projekt/a', id, 'pause')
    route.hear(passed)
    await route.contexts.settled()
    expect(await route.call(workContextEvents.facts, { id }, page(1))).toMatchObject({
      value: {
        facts: [
          { kind: 'session', state: 'recorded' },
          { kind: 'test', state: 'held' }
        ]
      }
    })
    expect(await route.call(workContextEvents.settleHeld, { id, decision: 'take' }, page(1))).toMatchObject({
      value: { state: 'active', revision: 2 }
    })
    expect(route.sent).toContainEqual({
      page: 1,
      channel: 'work-contexts.lifecycle-changed',
      value: { id, at: expect.any(Number) }
    })
  })

  it('beantwortet nur bekannte Anlässe', async () => {
    const { route, id } = await seeded()
    expect(
      await route.call(workContextEvents.answerClosing, { id, cause: 'erfunden', decision: 'complete' }, page(1))
    ).toEqual({ reason: 'not-found' })
  })

  it('„Arbeitsstand aktualisieren“ liest das Board und folgt seinen neuen Ständen', async () => {
    const board = fakeBoard(snapshot({ tickets: [ticket({ status: 'resolved' })] }))
    const { route, id } = await seeded(board.feed)
    await route.contexts.link('/projekt/a', id, { kind: 'ticket', ref: T1 })
    expect(await route.call(workContextEvents.refresh, { id }, page(1))).toEqual({ value: { added: 2 } })
    board.change(snapshot({ tickets: [ticket({ status: 'resolved' })] }))
    board.change(snapshot({ tickets: [ticket({ status: 'in-progress' })] }))
    await route.contexts.settled()
    const facts = await route.call(workContextEvents.facts, { id }, page(1))
    if (!('value' in facts)) throw new Error('keine Fakten')
    expect(facts.value.facts.map((fact) => fact.kind)).toEqual(['session', 'ticket', 'feature-done', 'ticket'])
  })
})
