import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createNativeSessions } from '@src/main/sessions'
import { createSessionOwnership } from '@src/main/providers'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { reattached } from '@src/main/sessions/native-recovery'

const root = absolutePath('/a')
const usage = { used: 900, limit: 1000, origin: 'reported' } as const

async function running() {
  const data = nativeAppData()
  const ownership = createSessionOwnership()
  const provider = fakeNativeProvider('wait')
  const source = vi.spyOn(provider, 'open')
  const registry = createNativeSessions(
    jsonNativeHistory(data),
    provider,
    fakeNativeFolders(),
    undefined,
    undefined,
    ownership
  )
  const opened = await registry.open(root)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = registry.find(root, sessionId)
  const emit = source.mock.calls[0]?.[1]
  if ('reason' in found || !emit) throw Error('Quelle fehlt')
  const item = found.value
  const options = { profile: 'read-only' as const, effort: null, model: 'm' }
  await item.start({ commandId: 'one', sessionId, prompt: 'Test', references: [], options })
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const run = { sessionId, runId: item.snapshot.runId }
  emit({ ...run, kind: 'context-usage', usage, sequence: 3 })
  expect(item.snapshot.contextUsage).toEqual({ ...usage, model: 'm', current: true })
  return { data, ownership, provider, registry, item, emit, run, sessionId }
}

it('zeigt nach Wiederanbindung den früheren Kontextwert nur als zuletzt bekannt', async () => {
  const { data, ownership, registry, item, emit, run, sessionId } = await running()
  emit({ ...run, kind: 'completed', sequence: 4 })
  expect(item.snapshot.contextUsage?.current).toBe(true)
  expect(reattached(item.snapshot, item.snapshot).contextUsage).toEqual({ ...usage, model: 'm', current: false })
  expect(await item.close()).toEqual({ value: true })

  const second = createNativeSessions(
    jsonNativeHistory(data),
    fakeNativeProvider(),
    fakeNativeFolders(),
    undefined,
    undefined,
    ownership
  )
  const again = second.find(root, sessionId)
  if ('reason' in again) throw Error(again.reason)
  expect(await again.value.resume()).toHaveProperty('value')
  expect(again.value.snapshot.contextUsage).toEqual({ ...usage, model: 'm', current: false })
  second.dispose()
  registry.dispose()
})

it('hält die Messung nach wiederhergestelltem laufendem Auftrag nur als zuletzt bekannt', async () => {
  const { provider, registry, item, emit, sessionId } = await running()
  provider.recover = async (snapshot) => ({
    value: { ...snapshot, contextUsage: { ...usage, model: 'm', current: true } }
  })
  emit({ kind: 'connection-lost', sessionId, sequence: 4 })
  await vi.waitFor(() => expect(item.snapshot).not.toHaveProperty('control'))
  expect(item.snapshot.phase).toBe('active')
  expect(item.snapshot.contextUsage).toEqual({ ...usage, model: 'm', current: false })
  registry.dispose()
})
