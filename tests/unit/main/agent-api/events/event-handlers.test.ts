/**
 * `events.subscribe` (agenten-zugriff/42) durch das echte Tor, mit dem echten Sink und einem Journal im Speicher: nur der
 * eigene Ordner, nur freigegebene Arten, Nachholen ab einer Kennung und ein Cursor, den es nicht mehr gibt.
 */
import { expect, it, vi } from 'vitest'
import { createAgentApiGate, type StreamElement } from '@src/main/agent-api'
import { eventHandlers } from '@src/main/agent-api/events/handlers'
import { CALLER_EVENTS, eventsSubscribe } from '@src/shared/agent-api/operations/follow-what-happens'
import { absolutePath } from '@src/shared/brands'
import { coreEvents } from '@src/shared/contract/events'
import { JOURNAL_PAGE } from '@src/shared/contract/events/since'
import { sinkWithFeed } from '@tests/fakes/event-feed'
import { codex, owner, U } from '@tests/support/agent-api-example'

const V = absolutePath('/v')
const holder = { kind: 'client', clientId: 'codex-1' }
const session = '5f0c8e2a-3b1d-4c7e-9a64-2d8f1b7e0c93'

function world(level: 'view' | 'see' = 'see', streamBufferBytes?: number) {
  const events = sinkWithFeed()
  const verdict = () =>
    level === 'see' ? ({ ok: true, level } as const) : ({ reason: 'access-pending', askable: false } as const)
  const gate = createAgentApiGate({
    operations: [eventsSubscribe],
    handlers: eventHandlers({ events: events.feed, catalog: { available: () => [] } }),
    access: { check: verdict, peek: verdict, onChange: () => ({ dispose: () => {} }) },
    ...(streamBufferBytes !== undefined && { streamBufferBytes })
  })
  async function follow(input: object = {}, caller: typeof codex | typeof owner = codex) {
    const operation = eventsSubscribe.id
    const stream =
      caller.kind === 'owner'
        ? await gate.forWindow.subscribe({ operation, caller, input })
        : await gate.subscribe({ operation, caller, input })
    if ('reason' in stream) return { reason: stream.reason, next: () => Promise.reject(new Error(stream.reason)) }
    const elements = stream[Symbol.asyncIterator]()
    return { next: async () => (await elements.next()).value as StreamElement & { snapshot: unknown; change: unknown } }
  }
  const files = (environment: string, folder: string) => events.publish('files.changed', { environment, folder })
  return { ...events, files, follow }
}

it.each([codex, owner])('$kind: nur Ereignisse des eigenen Ordners und nur freigegebene Arten', async (caller) => {
  const { files, follow, publish } = world()
  const { next } = await follow({}, caller)
  expect(await next()).toEqual({ seq: 0, snapshot: { cursor: null, events: [] } })
  files(V, 'fremd')
  publish('access.requested', { environment: U, holder, level: 'see' })
  publish('session.ended', { sessionId: session, kind: 'cli' })
  publish('terminal.ended', { terminalId: 'terminal-7', kind: 'shell', end: 'exited' })
  files(U, 'src')
  expect(await next()).toEqual({
    seq: 5,
    change: { id: 'b1:5', name: 'files.changed', at: 42, payload: { environment: U, folder: 'src' } }
  })
})

it('gibt frei, was der Katalog freigibt: nichts über andere Aufrufer oder den Rechner', () => {
  const kept = coreEvents.map(({ name }) => name).filter((name) => !(CALLER_EVENTS as string[]).includes(name))
  // Bewusst wörtlich: Eine neue Art ist zu, bis `forCallers` sie freigibt.
  expect([...new Set(kept.map((name) => name.split('.')[0]))].toSorted()).toEqual([
    'access',
    'app',
    'extension',
    'interactions',
    'mcp-endpoint',
    'setting',
    'system-monitor',
    'terminal',
    'work-context'
  ])
})

it('`names` engt ein; eine nicht freigegebene Art ist keine gültige Eingabe', async () => {
  const { files, follow, publish } = world()
  const { next } = await follow({ names: ['environment.opened'] })
  await next()
  files(U, 'src')
  publish('environment.opened', { environment: U })
  expect(await next()).toMatchObject({ change: { name: 'environment.opened' } })
  expect((await follow({ names: ['access.granted'] })).reason).toBe('invalid-input')
})

it('ohne „Sehen“ kein Strom', async () => {
  expect((await world('view').follow()).reason).toBe('access-pending')
})

it('holt ab einer Kennung nach, ohne Lücke und ohne Doppeltes, auch was beim Lesen geschieht', async () => {
  const { files, follow, journal } = world()
  for (const folder of ['a', 'b']) files(U, folder)
  files(V, 'fremd')
  files(U, 'c')
  const { since } = journal
  // Während das Journal gelesen wird, geschieht noch etwas.
  journal.since = async (cursor, keep) => {
    journal.since = since
    files(U, 'dazwischen')
    return since.call(journal, cursor, keep)
  }
  const { next } = await follow({ after: 'b1:1' })
  const first = await next()
  expect(first).toMatchObject({ seq: 4, snapshot: { cursor: 'b1:4' } })
  expect(first).not.toHaveProperty('missed')
  const { events } = first.snapshot as { events: { payload: { folder: string } }[] }
  expect(events.map(({ payload }) => payload.folder)).toEqual(['b', 'c'])
  expect(await next()).toMatchObject({ seq: 5, change: { payload: { folder: 'dazwischen' } } })
})

it('liegt die Kennung zu weit zurück: `missed` und ein neuer Stand, danach läuft der Strom', async () => {
  const { files, follow } = world()
  for (let folder = 0; folder < JOURNAL_PAGE + 2; folder += 1) files(U, `f${folder}`)
  for (const after of ['alt1:7', 'b1:1']) {
    const { next } = await follow({ after })
    const cursor = expect.stringMatching(/^b1:\d+$/) as string
    expect(await next()).toMatchObject({ missed: true, snapshot: { cursor, events: [] } })
    files(U, 'neu')
    expect(await next()).toMatchObject({ change: { payload: { folder: 'neu' } } })
  }
})

it('fällt der Leser zurück, holt der neue Stand nichts doppelt nach', async () => {
  const { files, follow } = world('see', 200)
  files(U, 'a')
  files(U, 'b')
  const { next } = await follow({ after: 'b1:1' })
  expect(await next()).toMatchObject({ snapshot: { events: { length: 1 } } })
  for (const folder of ['c', 'd', 'e', 'f']) files(U, folder)
  await vi.waitFor(async () => expect(await next()).toMatchObject({ missed: true, snapshot: { events: [] } }))
})

it('ein Ereignis einer abgeschalteten Erweiterung kommt nicht, auch nicht beim Nachholen', async () => {
  const { files, follow, publish, turnOff } = world()
  files(U, 'a')
  publish('canvas.saved', { environment: U, canvas: 'a.canvas' })
  turnOff('canvas')
  const { next } = await follow({ after: 'b1:1' })
  expect(await next()).toMatchObject({ snapshot: { events: [] } })
  publish('canvas.saved', { environment: U, canvas: 'b.canvas' })
  files(U, 'b')
  expect(await next()).toMatchObject({ change: { name: 'files.changed' } })
})
