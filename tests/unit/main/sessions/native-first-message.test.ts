/** Der Thread vor der ersten Nachricht und das Fortsetzen (cli-aufrufe/58), ohne Codex: nur der Vertrag des Ports. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { accountId, providerId, threadId } from '@src/shared/sessions/native-values'
import { setup } from './native-session-setup'

const root = absolutePath('/a')
const fresh = parse(threadId, 'neu')
const alias = (thread: string) => ({ provider: 'fake', instance: 'fake', scope: 'native', account: 'local', thread })

const registries: { dispose(): void }[] = []
afterEach(() => registries.splice(0).forEach((registry) => registry.dispose()))
async function chat(mode?: 'complete') {
  const test = await setup(mode)
  registries.push(test.registry)
  return test
}

describe('vor der ersten Nachricht', () => {
  it('fragt den Anbieter nur beim ersten Auftrag nach dem Thread', async () => {
    const { provider, item, draft, sessionId } = await chat('complete')
    const { threadId: before } = item.snapshot
    const ready = (provider.ready = vi.fn(async () => ({ value: before })))
    expect(await item.start(draft)).toHaveProperty('value')
    expect(await item.start({ ...draft, commandId: 'two' })).toHaveProperty('value')
    expect(ready).toHaveBeenCalledExactlyOnceWith(sessionId)
    expect(item.snapshot.threadId).toBe(before)
  })

  it('sendet nichts, wenn der Anbieter ablehnt, und behält den Auftrag nicht', async () => {
    const { provider, item, draft, start } = await chat()
    provider.ready = async () => ({ reason: 'timeout' })
    expect(await item.start(draft)).toEqual({ reason: 'timeout' })
    expect(start).not.toHaveBeenCalled()
    expect(item.entry.conversation.history).toEqual([])
    delete provider.ready
    expect(await item.start(draft)).toHaveProperty('value')
  })

  it('sendet nichts, wenn die Verbindung währenddessen verloren geht', async () => {
    const { provider, item, draft, start, emit, sessionId } = await chat()
    provider.ready = async () => {
      emit({ kind: 'connection-lost', sessionId, sequence: item.snapshot.sequence + 1 })
      return { value: fresh }
    }
    expect(await item.start(draft)).toEqual({ reason: 'connection-lost' })
    expect(start).not.toHaveBeenCalled()
    expect(item.snapshot.threadId).not.toBe('neu')
  })

  it('sendet nichts an einen Thread, den schon ein anderes Gespräch belegt', async () => {
    const { provider, item, draft, start, ownership } = await chat()
    expect(ownership.reserve(draft.sessionId.replace(/^./, 'x') as typeof draft.sessionId, alias('neu'))).toBeDefined()
    provider.ready = async () => ({ value: fresh })
    expect(await item.start(draft)).toEqual({ reason: 'busy' })
    expect(start).not.toHaveBeenCalled()
    expect(item.snapshot.phase).toBe('ended')
  })

  it('schließt nach verlorener Verbindung nur die alte Quelle, nie die wieder verbundene', async () => {
    const { provider, item, draft, emit, sessionId, start } = await chat()
    emit({ kind: 'connection-lost', sessionId, sequence: 1 })
    expect(item.snapshot.phase).toBe('ended')
    expect(await item.resume()).toHaveProperty('value')
    const close = vi.spyOn(provider, 'close')
    expect(await item.resume()).toHaveProperty('value')
    expect(close).not.toHaveBeenCalled()
    expect(await item.start(draft)).toHaveProperty('value')
    expect(start).toHaveBeenCalledOnce()
  })

  it('öffnet ein vom Nutzer beendetes Gespräch nicht von selbst wieder', async () => {
    const { item, draft, start } = await chat()
    expect(await item.close()).toEqual({ value: true })
    expect(await item.start(draft)).toEqual({ reason: 'connection-lost' })
    expect(start).not.toHaveBeenCalled()
  })
})

describe('Fortsetzen', () => {
  it.each([
    ['ohne Zugang', { state: 'sign-in-required', subscription: false, reason: 'signed-out' }, 'signed-out'],
    ['mit anderem Konto', { state: 'ready', subscription: true, accountId: parse(accountId, 'zwei') }, 'wrong-account']
  ] as const)('%s nennt den Grund und fragt den Anbieter nicht', async (_, connection, reason) => {
    const { provider, item } = await chat()
    await item.close()
    const resume = vi.spyOn(provider, 'resume')
    provider.connection = async () => connection
    expect(await item.resume()).toEqual({ reason })
    expect(resume).not.toHaveBeenCalled()
  })

  it('weist einen anderen Anbieter ab', async () => {
    const { item } = await chat()
    await item.close()
    item.entry.conversation.snapshot = { ...item.snapshot, providerId: parse(providerId, 'andere') }
    expect(await item.resume()).toEqual({ reason: 'unsupported' })
  })

  it('schließt die Quelle, wenn sie einen anderen Stand nennt', async () => {
    const { provider, item, registry, sessionId } = await chat()
    await item.close()
    const { snapshot } = item
    provider.resume = async () => ({ value: { ...snapshot, phase: 'free', sequence: snapshot.sequence + 1 } })
    const close = vi.spyOn(provider, 'close')
    expect(await item.resume()).toEqual({ reason: 'wrong-session' })
    expect(close).toHaveBeenCalledWith(sessionId)
    expect(registry.find(root, sessionId)).toMatchObject({ value: { snapshot: { phase: 'ended' } } })
  })
})
