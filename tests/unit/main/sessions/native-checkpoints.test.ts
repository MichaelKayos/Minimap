import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { afterEach, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createNativeSessions } from '@src/main/sessions'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'

const root = absolutePath('/repo')
afterEach(() => vi.useRealTimers())

async function setup() {
  const data = nativeAppData()
  const provider = fakeNativeProvider('wait')
  const opened = vi.spyOn(provider, 'open')
  const start = vi.spyOn(provider, 'start')
  const registry = createNativeSessions(jsonNativeHistory(data), provider, fakeNativeFolders())
  const created = await registry.open(root)
  if ('reason' in created) throw Error(created.reason)
  const { sessionId } = created.value.snapshot
  const item = registry.find(root, sessionId)
  const emit = opened.mock.calls[0]?.[1]
  if ('reason' in item || !emit) throw Error('Session fehlt')
  await item.value.start({
    sessionId,
    commandId: 'one',
    prompt: 'Test',
    references: [],
    options: { profile: 'read-only', effort: null, model: 'm' }
  })
  const snapshot = item.value.snapshot
  if (snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const run = { sessionId, runId: snapshot.runId }
  const changed = vi.fn()
  registry.overview.follow(root, changed)
  const failure = vi.spyOn(data, 'update').mockReturnValue({ ok: false, reason: 'io' })
  emit({ ...run, kind: 'text-delta', text: 'Antwort', sequence: 3 })
  const complete = () => emit({ ...run, kind: 'completed', sequence: 4 })
  return { data, registry, start, changed, failure, complete, sessionId }
}

it('speichert Laufzeiten ohne geöffnete Detailseite im normalen Journal', async () => {
  const { data, registry, failure, complete } = await setup()
  failure.mockRestore()
  const enabled = vi.fn(() => true)
  const policy = registry.retainRunLogs(enabled)
  complete()
  registry.flushHistory()
  const saved = jsonNativeHistory(data).load()
  if ('reason' in saved) throw Error(saved.reason)
  expect(saved.value[0]?.retainedThrough).toBe(1)
  const turn = saved.value[0]?.conversation.history[0]
  expect(turn?.prompt).toBe('Test')
  expect(turn?.observed?.[4]).toBeGreaterThanOrEqual(turn?.submittedAt ?? 0)
  expect(turn?.events.at(-1)?.kind).toBe('completed')
  policy.dispose()
  enabled.mockClear()
  registry.saveLinks()
  expect(enabled).not.toHaveBeenCalled()
  registry.dispose()
})
it.each([true, false])(
  'meldet den ungesicherten Verlauf und sichert ohne erneuten Auftrag (Timer %s)',
  async (timer) => {
    vi.useFakeTimers()
    const { registry, data, start, changed, failure, complete, sessionId } = await setup()
    if (timer) vi.advanceTimersByTime(250)
    else complete()
    expect(registry.overview.list(root).sessions[0]?.historyUnsaved).toBe(true)
    expect(changed).toHaveBeenCalled()
    if (timer) complete()
    expect(registry.flushHistory(absolutePath('/anders'))).toBe(true)
    expect(registry.flushHistory(root)).toBe(false)
    failure.mockRestore()
    expect(registry.flushHistory(root)).toBe(true)
    expect(registry.overview.list(root).sessions[0]?.historyUnsaved).toBeFalsy()
    registry.dispose()
    const restored = createNativeSessions(jsonNativeHistory(data), fakeNativeProvider(), fakeNativeFolders()).find(
      root,
      sessionId
    )
    if ('reason' in restored) throw Error(restored.reason)
    expect(restored.value.snapshot.lastRun?.result.kind).toBe('completed')
    expect(restored.value.entry.conversation.history[0]?.events).toContainEqual(
      expect.objectContaining({ text: 'Antwort' })
    )
    expect(start).toHaveBeenCalledOnce()
  }
)

it('prüft beim Schließen auch eine noch ausstehende Sicherung vor Ablauf der Frist', async () => {
  const { registry, complete } = await setup()
  const first = registry.historyRevision(root)
  expect(first).not.toBe('')
  expect(registry.flushHistory()).toBe(false)
  expect(registry.historyRevision()).toBe(first)
  expect(registry.historyRevision(absolutePath('/anders'))).toBe('')
  complete()
  expect(registry.historyRevision()).not.toBe(first)
  expect(registry.overview.list(root).sessions[0]?.historyUnsaved).toBe(true)
  registry.dispose()
})

it('verwirft beim fehlgeschlagenen Öffnen auch die ungesicherte Abschlussmeldung', async () => {
  const data = nativeAppData()
  vi.spyOn(data, 'update').mockReturnValue({ ok: false, reason: 'io' })
  const registry = createNativeSessions(jsonNativeHistory(data), fakeNativeProvider(), fakeNativeFolders())
  expect(await registry.open(root)).toEqual({ reason: 'storage' })
  expect(registry.overview.list(root).sessions).toEqual([])
  expect(registry.outstanding()).toBe(false)
  expect(registry.flushHistory()).toBe(true)
  registry.dispose()
})

it('lässt beim Zurückrollen die ungesicherte Antwort eines anderen Chats erhalten', async () => {
  const { registry, complete } = await setup()
  complete()
  const before = registry.historyRevision(root)
  expect(await registry.open(root)).toEqual({ reason: 'storage' })
  expect(registry.historyRevision(root)).toBe(before)
  expect(registry.flushHistory(root)).toBe(false)
  expect(registry.overview.list(root).sessions).toHaveLength(1)
  registry.dispose()
})
