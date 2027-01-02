import { memoryHistory } from '@tests/fakes/native-history'
/**
 * Native Sessions melden Status und Ende über die eine Quelle `session-events.ts` (session-ereignisse/02): jeder
 * Wechsel von `nativeStatus` sofort, gleiche Werte nicht doppelt, nichts beim Laden des Registers.
 */
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { testNativeSessions as createNativeSessions } from '@tests/fakes/native-registry'
import { createSessionEvents } from '@src/main/sessions/session-events'
import { testSessionRegister } from '@tests/fakes/session-service'
import { type SessionService } from '@src/main/sessions'
import { createSessionOwnership } from '@src/main/providers'
import { accountId } from '@src/shared/sessions/native-values'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { recordingEvents } from '@tests/fakes/event-sink'
import type { NativeEvent, NativeSnapshot } from '@src/shared/sessions/native-session'
import { asObject } from '@src/shared/util/as-object'

const root = absolutePath('/a')
const draftOf = (sessionId: NativeSnapshot['sessionId']) => ({
  commandId: 'one',
  sessionId,
  prompt: 'Test',
  references: [],
  options: { profile: 'read-only' as const, effort: null, model: 'm' }
})

function registryWith(
  mode: 'question' | 'complete' | 'wait',
  data = nativeAppData(),
  provider = fakeNativeProvider(mode),
  sessionRegister?: SessionService
) {
  const sink = recordingEvents()
  const source = createSessionEvents({ sink, environments: () => [], sessionRegister })
  const readText = vi.fn(async () => ({ text: 'alt', version: '1' }))
  const registry = createNativeSessions(
    memoryHistory(data),
    provider,
    fakeNativeFolders(),
    { readText },
    undefined,
    createSessionOwnership(),
    [],
    { sessions: source }
  )
  /** Was gemeldet wurde, kurz: der Status oder der Name des Ereignisses. */
  const reported = () =>
    sink.events.map((event) => asObject(event.payload)['status'] ?? event.name.replace('session.', ''))
  return { registry, provider, sink, reported, data }
}

/** Öffnet eine Session; `emit` ist der Weg des Anbieters in die Konversation, wie ihn `open` bekam. */
async function opened(mode: 'question' | 'complete' | 'wait') {
  const parts = registryWith(mode)
  let source: ((event: NativeEvent) => void) | undefined
  const open = parts.provider.open.bind(parts.provider)
  parts.provider.open = (input, emit) => {
    source = emit
    return open(input, emit)
  }
  const emit = (event: NativeEvent) => source?.(event)
  const reply = await parts.registry.open(root)
  if ('reason' in reply) throw Error(reply.reason)
  const { sessionId } = reply.value.snapshot
  const found = parts.registry.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  return { ...parts, item: found.value, sessionId, emit }
}

it('eine neue Session meldet ihren ersten Status mit kind native, Anbieter und Umgebung', async () => {
  const { sink, sessionId } = await opened('wait')
  expect(sink.events.map(({ name, payload }) => [name, payload])).toEqual([
    ['session.status-changed', { sessionId, kind: 'native', provider: 'fake', status: 'free', environment: root }]
  ])
  expect(sink.events[0]?.payload).not.toHaveProperty('parent')
})

it('started, requested, resolved, completed: genau eine Meldung je Wechsel, keine bei gleichem Status', async () => {
  const { item, sessionId, reported } = await opened('question')
  await item.start(draftOf(sessionId))
  const state = item.snapshot
  if (state.phase !== 'active') throw Error('Lauf fehlt')
  const [request] = state.pending
  if (!request) throw Error('Frage fehlt')

  await item.answer({ sessionId, runId: state.runId, ...request, decision: 'deny' })

  // `text-delta` zwischen `started` und `requested` ändert den Status nicht.
  expect(reported()).toEqual(['free', 'running', 'needs-you', 'running', 'run-finished', 'free'])
})

it('Unterbrechen meldet nichts für interrupting, nur das Ende des Laufs', async () => {
  const { item, sessionId, reported } = await opened('wait')
  await item.start(draftOf(sessionId))
  const state = item.snapshot
  if (state.phase !== 'active') throw Error('Lauf fehlt')

  await item.interrupt({ sessionId, runId: state.runId })

  expect(reported()).toEqual(['free', 'running', 'run-finished', 'free'])
})

it('Wiederverbinden: running, reconnecting, running meldet nichts', async () => {
  const { item, provider, sessionId, emit, reported } = await opened('wait')
  await item.start(draftOf(sessionId))
  provider.recover = async (snapshot) => ({ value: snapshot })

  emit({ kind: 'connection-lost', sessionId, sequence: item.snapshot.sequence + 1 })
  expect(item.snapshot).toMatchObject({ phase: 'active', control: 'reconnecting' })
  await vi.waitFor(() => expect(item.snapshot).not.toHaveProperty('control'))

  expect(reported()).toEqual(['free', 'running'])
})

it('Schließen meldet genau einmal session.ended, Fortsetzen meldet den Status zurück', async () => {
  const { item, sink, sessionId, reported } = await opened('wait')

  expect(await item.close()).toEqual({ value: true })
  expect(await item.close()).toEqual({ reason: 'connection-lost' })
  expect(await item.resume()).toHaveProperty('value')
  await item.start(draftOf(sessionId))

  expect(reported()).toEqual(['free', 'ended', 'free', 'running'])
  expect(sink.events[1]?.payload).toEqual({ sessionId, kind: 'native', provider: 'fake' })
})

it('Verbindung verloren ohne Wiederanbindung meldet einmal session.ended', async () => {
  const { item, sessionId, emit, reported } = await opened('wait')
  await item.start(draftOf(sessionId))

  const { sequence } = item.snapshot
  emit({ kind: 'connection-lost', sessionId, sequence: sequence + 1 })
  emit({ kind: 'connection-lost', sessionId, sequence: sequence + 2 })

  expect(reported().filter((name) => name === 'ended')).toHaveLength(1)
  expect(reported().at(-1)).toBe('ended')
})

it('scheitert das Speichern einer neuen Session, kommt gar kein Ereignis, auch kein session.ended', async () => {
  const data = nativeAppData()
  vi.spyOn(data, 'update').mockReturnValue({ ok: false, reason: 'io' })
  const { registry, reported } = registryWith('wait', data)

  expect(await registry.open(root)).toEqual({ reason: 'storage' })

  expect(reported()).toEqual([])
  registry.dispose()
})

it('nach dem Abbau meldet eine späte Antwort des Anbieters nichts mehr', async () => {
  const { registry, item, provider, sessionId, reported } = await opened('wait')
  await item.start(draftOf(sessionId))
  const state = item.snapshot
  if (state.phase !== 'active') throw Error('Lauf fehlt')
  let answer: (reply: { reason: 'connection-lost' }) => void = () => {}
  provider.interrupt = () => new Promise((resolve) => (answer = resolve))
  const interrupted = item.interrupt({ sessionId, runId: state.runId })
  const before = reported()

  registry.dispose()
  answer({ reason: 'connection-lost' })
  await interrupted

  expect(reported()).toEqual(before)
})

it('eine Subsession trägt parent aus parentLink.sessionId', async () => {
  const { registry, provider, sink, sessionId: parent } = await opened('wait')
  const account = parse(accountId, 'local')
  const child = await registry.openLinked(root, root, 'kind', provider, {
    accountId: account,
    text: '',
    name: 'Teilaufgabe',
    parentLink: { kind: 'task', id: 'link', sessionId: parent }
  })
  if ('reason' in child) throw Error(child.reason)

  expect(sink.events.at(-1)?.payload).toEqual({
    sessionId: child.value.snapshot.sessionId,
    kind: 'native',
    provider: 'fake',
    status: 'free',
    environment: root,
    parent
  })
})

it('das Register mit drei gespeicherten Sessions laden meldet nichts, erst ein Wechsel danach', async () => {
  const data = nativeAppData()
  const before = registryWith('wait', data)
  const ids = []
  for (const _ of [1, 2, 3]) {
    const reply = await before.registry.open(root)
    if ('reason' in reply) throw Error(reply.reason)
    ids.push(reply.value.snapshot.sessionId)
  }
  // Die zweite hat einen abgeschlossenen Lauf: Ihr gespeicherter `lastRun` meldet beim Laden nichts.
  const done = before.registry.find(root, ids[1]!)
  if ('reason' in done) throw Error(done.reason)
  await done.value.start(draftOf(ids[1]!))
  const run = done.value.snapshot
  if (run.phase !== 'active') throw Error('Lauf fehlt')
  await done.value.interrupt({ sessionId: ids[1]!, runId: run.runId })
  // Die dritte läuft beim Speichern noch: Beim Laden wird sie als unklar beendet, ohne Meldung.
  const running = before.registry.find(root, ids[2]!)
  if ('reason' in running) throw Error(running.reason)
  await running.value.start(draftOf(ids[2]!))

  const after = registryWith('wait', data)
  const listed = after.registry.list(root)
  if ('reason' in listed) throw Error(listed.reason)
  expect(listed.value).toHaveLength(3)
  const free = after.registry.find(root, ids[0]!)
  if ('reason' in free) throw Error(free.reason)
  // Erneutes Anhängen an eine freie Session ist kein Wechsel.
  expect(await free.value.resume()).toHaveProperty('value')
  expect(after.reported()).toEqual([])

  await free.value.start(draftOf(ids[0]!))
  expect(after.reported()).toEqual(['running'])
})

describe('session.run-finished (session-ereignisse/03)', () => {
  const finished = (sink: ReturnType<typeof recordingEvents>) =>
    sink.events.filter(({ name }) => name === 'session.run-finished').map(({ payload }) => payload)

  async function running() {
    const parts = await opened('wait')
    await parts.item.start(draftOf(parts.sessionId))
    const state = parts.item.snapshot
    if (state.phase !== 'active') throw Error('Lauf fehlt')
    return { ...parts, runId: state.runId, sequence: state.sequence }
  }

  it('completed: zuerst run-finished, dann der neue Status, mit Kennung, Art, Anbieter und Umgebung', async () => {
    const { item, sessionId, sink, reported } = await opened('complete')
    await item.start(draftOf(sessionId))

    expect(reported()).toEqual(['free', 'running', 'run-finished', 'free'])
    expect(finished(sink)).toEqual([
      { sessionId, kind: 'native', provider: 'fake', environment: root, result: 'completed' }
    ])
  })

  it('interrupted nach dem Unterbrechen', async () => {
    const { item, sessionId, runId, sink } = await running()
    await item.interrupt({ sessionId, runId })
    expect(finished(sink)).toMatchObject([{ result: 'interrupted' }])
  })

  it('failed ohne den Grund; er bleibt im Stand lesbar', async () => {
    const { item, sessionId, runId, sequence, sink, emit, reported } = await running()
    emit({ kind: 'failed', sessionId, runId, sequence: sequence + 1, reason: 'rate-limited', reusable: true })

    expect(finished(sink)).toEqual([
      { sessionId, kind: 'native', provider: 'fake', environment: root, result: 'failed' }
    ])
    expect(item.snapshot.lastRun?.result).toEqual({ kind: 'failed', reason: 'rate-limited' })
    expect(reported().slice(-2)).toEqual(['run-finished', 'free'])
  })

  it('ein Fehlschlag, der die Session beendet, meldet run-finished vor session.ended', async () => {
    const { sessionId, runId, sequence, emit, reported } = await running()
    emit({ kind: 'failed', sessionId, runId, sequence: sequence + 1, reason: 'rate-limited', reusable: false })
    expect(reported().slice(-2)).toEqual(['run-finished', 'ended'])
  })

  it('connection-lost während eines Laufs: unknown, dann session.ended', async () => {
    const { sessionId, sequence, emit, sink, reported } = await running()
    emit({ kind: 'connection-lost', sessionId, sequence: sequence + 1 })

    expect(reported().slice(-2)).toEqual(['run-finished', 'ended'])
    expect(finished(sink)).toMatchObject([{ result: 'unknown' }])
  })

  it('jeder Lauf meldet genau einmal, auch zwei Läufe nacheinander', async () => {
    const { item, sessionId, sink } = await opened('complete')
    await item.start(draftOf(sessionId))
    await item.start({ ...draftOf(sessionId), commandId: 'two' })
    expect(finished(sink)).toHaveLength(2)
  })
})

it('trägt einen nativen Chat als eigenen ein, auch wenn die Zeile älter ist als das Feld (sessions/104)', async () => {
  const book = testSessionRegister(
    { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) },
    { error: vi.fn() }
  )
  const { registry } = registryWith('wait', undefined, undefined, book)
  const reply = await registry.open(root)
  if ('reason' in reply) throw Error(reply.reason)
  expect(book.get(reply.value.snapshot.sessionId)?.own).toBe(true)

  const old = { kind: 'native', holder: 'core', provider: 'fake', place: { environment: root, cwd: root } } as const
  const { id } = book.start(old)
  expect(book.get(id)?.own).toBeUndefined()
  book.start({ ...old, handle: id, own: true })
  expect(book.get(id)?.own).toBe(true)
})
