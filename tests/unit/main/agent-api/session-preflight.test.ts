import { expect, it, vi } from 'vitest'
import { createAgentApiGate } from '@src/main/agent-api'
import { preflightHandlers } from '@src/main/agent-api/sessions/preflight'
import * as ops from '@src/shared/agent-api/operations/native-preflight'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { sessionReaders } from '@tests/fakes/session-readers'
import { codex, U } from '@tests/support/agent-api-example'
import { absolutePath } from '@src/shared/brands'

it('bindet Verlauf, Kontostand und Optionen an den Ordner und prüft die Richtlinie nach der Abfrage erneut', async () => {
  const readers = sessionReaders(U)
  const provider = fakeNativeProvider('wait')
  const discover = vi.fn(async () => ({ value: { kind: 'list' as const, items: [] } }))
  provider.discover = discover
  let allowed = true
  const native = testSessions(
    nativeAppData(),
    provider,
    fakeNativeFolders(),
    undefined,
    (root, use) => allowed && root === U && use.profile !== 'approval',
    readers.register.ownership
  )
  try {
    const opened = await native.open(U)
    if ('reason' in opened) throw Error(opened.reason)
    const { sessionId: session, providerId } = opened.value.snapshot
    const gate = createAgentApiGate({
      operations: [
        ops.nativeDiscover,
        ops.nativeFolderFiles,
        ops.nativeFolderSkills,
        ops.nativeFolders,
        ops.providersCapabilities,
        ops.providersRuntime,
        ops.providersConnection
      ] as const,
      handlers: preflightHandlers({ ...readers, native: () => native }),
      access: {
        check: () => ({ ok: true, level: 'see' }),
        peek: () => ({ ok: true, level: 'see' }),
        onChange: () => ({ dispose() {} })
      }
    })
    const call = (operation: string, input: object = { provider: providerId }, environment = U) =>
      gate.answer({ operation, input, caller: { ...codex, environment }, folder: environment })
    expect(await call('native.discover', { session }, absolutePath('/other'))).toHaveProperty('reason')
    expect(discover).not.toHaveBeenCalled()
    expect(await call('native.discover', { session })).toMatchObject({ value: { result: { kind: 'list' } } })
    expect(await call('providers.capabilities')).toMatchObject({ value: { result: { profiles: ['read-only'] } } })
    const caps = vi.spyOn(provider, 'capabilities')
    for (const reason of ['offline', 'not-installed', 'signed-out', 'program-incompatible', 'account-off'] as const) {
      caps.mockResolvedValueOnce({ reason })
      expect(await call('providers.capabilities')).toEqual({ reason })
    }
    expect(await call('providers.connection', { provider: 'unbekannt' })).toHaveProperty('reason', 'unsupported')
    expect(await call('providers.capabilities', { provider: 'unbekannt' })).toHaveProperty('reason', 'missing')
    const account = await call('providers.connection')
    expect(account).toHaveProperty('value.result.accountId')
    expect(JSON.stringify(account)).not.toMatch(/token|secret/i)
    const connection = provider.connection.bind(provider)
    vi.spyOn(provider, 'connection').mockImplementationOnce(async () => {
      allowed = false
      return connection()
    })
    expect(await call('providers.connection')).toEqual({ reason: 'permission-required' })
    allowed = true
    vi.spyOn(native, 'refusal').mockReturnValueOnce({ reason: 'account-off' })
    caps.mockImplementationOnce(async () => {
      allowed = false
      return { reason: 'offline' }
    })
    expect(await call('providers.capabilities')).toEqual({ reason: 'account-off' })
    expect(await call('native.discover', { session })).toEqual({ reason: 'permission-required' })
    expect(discover).toHaveBeenCalledOnce()
  } finally {
    native.dispose()
  }
})
