import { it, expect, vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { absolutePath, sessionIdFrom } from '@src/shared/brands'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { setup } from './native-harness'

async function source(context: ReturnType<typeof setup>) {
  const { open, call, a } = context
  const { sessionId } = await open()
  await call(native.snapshot, sessionId, a)
  return {
    sessionId,
    id: crypto.randomUUID(),
    sequence: 0,
    name: 'Weiter',
    text: 'Prüfe A',
    files: ['src/main.ts'],
    folder: { key: 'root', path: '/root' },
    kind: 'native' as const,
    providerId: 'claude',
    accountId: 'local',
    confirmed: true as const
  }
}
it('erstellt genau einen eigenen Entwurf unter dem geprüften Konto und verknüpft beide Richtungen', async () => {
  const context = setup()
  const { call, a, b, other, data, claude } = context
  const input = await source(context)
  const start = vi.spyOn(claude, 'start')
  expect(await call(native.transfer, input, other)).toHaveProperty('reason', 'missing')
  expect(await call(native.transfer, input, b)).toHaveProperty('reason', 'busy')
  expect(await call(native.transfer, { ...input, sequence: 1 }, a)).toHaveProperty('reason', 'busy')
  expect(await call(native.transfer, { ...input, folder: { key: 'root', path: '/changed' } }, a)).toHaveProperty(
    'reason',
    'missing-folder'
  )
  const reply = await call(native.transfer, input, a)
  if ('reason' in reply) throw Error(reply.reason)
  expect(start).not.toHaveBeenCalled()
  const id = reply.value.sessionId
  expect(id).not.toBe(input.sessionId)
  expect(await call(native.transfer, input, a)).toHaveProperty('reason', 'invalid-input')
  const next = setup('wait', data)
  expect(await next.call(native.transferInfo, input.sessionId, next.a)).toMatchObject({
    value: { links: [{ sessionId: id }] }
  })
  expect(await next.call(native.transferInfo, id, next.a)).toMatchObject({
    value: { links: [{ sessionId: input.sessionId }] }
  })
  const draft = await next.call(native.snapshot, id, next.a)
  expect(draft).toMatchObject({
    value: { history: [], draft: { text: input.text, references: [{ kind: 'file', entry: 'src/main.ts' }], items: [] } }
  })
  expect(draft).not.toHaveProperty('value.draft.options')
})
it('behält nach Kontowechsel die Auswahl, ohne den Empfänger zu öffnen', async () => {
  const context = setup()
  const { call, a, claude, data } = context
  const input = { ...(await source(context)), accountId: 'old' }
  const open = vi.spyOn(claude, 'open')
  expect(await call(native.transfer, input, a)).toHaveProperty('reason', 'wrong-account')
  expect(open).not.toHaveBeenCalled()
  const next = setup('wait', data)
  expect(await next.call(native.transferInfo, input.sessionId, next.a)).toMatchObject({
    value: { links: [], pending: { request: { text: input.text, files: input.files } } }
  })
})
it('beachtet Sperren für Übergaben an Quelle und Ziel', async () => {
  const policy = vi.fn((_: string, use: { handoff?: boolean }) => !use.handoff)
  const context = setup('wait', nativeAppData(), policy)
  const input = await source(context)
  expect(await context.call(native.transfer, input, context.a)).toHaveProperty('reason', 'permission-required')
})
it('öffnet bei unbestätigtem CLI-Start nicht erneut und findet bei Erfolg den Rückweg', async () => {
  const launch = vi
    .fn()
    .mockResolvedValueOnce({ reason: 'unclear' })
    .mockResolvedValue({ value: sessionIdFrom('agent-a') })
  const context = setup('wait', nativeAppData(), undefined, undefined, undefined, fakeNativeFolders(), () => launch)
  const { call, a, data } = context
  const input = { ...(await source(context)), kind: 'terminal' as const, providerId: 'codex', accountId: undefined }
  expect(await call(native.transfer, input, a)).toHaveProperty('reason', 'unclear')
  const { confirmed: _confirmed, accountId: _account, ...same } = input
  expect(await call(native.saveTransfer, same, a)).toHaveProperty('reason', 'unclear')
  expect(await call(native.transfer, input, a)).toHaveProperty('reason', 'unclear')
  expect(launch).toHaveBeenCalledOnce()
  expect(await call(native.transfer, { ...input, id: crypto.randomUUID() }, a)).toMatchObject({
    value: { sessionId: 'agent-a' }
  })
  const next = setup('wait', data)
  expect(await next.call(native.terminalSource, 'agent-a', next.a)).toMatchObject({
    value: { sessionId: input.sessionId }
  })
  expect(await next.call(native.terminalSource, 'agent-a', next.other)).toHaveProperty('reason', 'missing')
})
it('zweigt in der gewählten Arbeitskopie ab, ohne einen neuen Auftrag zu senden', async () => {
  const folders = fakeNativeFolders()
  const { call, open, a } = setup('complete', nativeAppData(), undefined, undefined, undefined, folders)
  const message = await open()
  const result = await call(native.start, message, a)
  if ('reason' in result) throw Error(result.reason)
  const folder = { key: 'other', path: absolutePath('/worktree') }
  vi.spyOn(folders, 'claim').mockResolvedValue({ value: { ...folder, dispose: vi.fn() } })
  const input = {
    sessionId: message.sessionId,
    commandId: message.commandId,
    sequence: result.value.snapshot.sequence,
    name: 'Zweig',
    text: 'Fortsetzung',
    folder
  }
  const next = await call(native.fork, input, a)
  if ('reason' in next) throw Error(next.reason)
  expect(next.value.history).toEqual([])
  expect(await call(native.transferInfo, message.sessionId, a)).toMatchObject({
    value: { links: [{ sessionId: next.value.snapshot.sessionId, cwd: folder.path }] }
  })
})

it('bewahrt bei fehlender Verbindung den Übergabeentwurf ohne Zugang oder Freigabe auf', async () => {
  const context = setup()
  const { call, a, b, data, claude } = context
  const { accountId: _account, confirmed: _confirmed, ...input } = await source(context)
  const auth = vi.spyOn(claude, 'connection')
  expect(await call(native.saveTransfer, input, b)).toHaveProperty('reason', 'busy')
  expect(await call(native.saveTransfer, input, a)).toEqual({ value: true })
  expect(auth).not.toHaveBeenCalled()
  const next = setup('wait', data)
  expect(await next.call(native.transferInfo, input.sessionId, next.a)).toEqual({
    value: { links: [], pending: { request: input, unclear: false } }
  })
})
it('verwirft die Übergabe, wenn der Schreibbesitz während der Verbindung verloren geht', async () => {
  const context = setup()
  const { call, a, send, claude } = context
  const input = await source(context)
  const original = claude.connection
  vi.spyOn(claude, 'connection').mockImplementationOnce(async () => {
    send(native.unsubscribe, input.sessionId, a)
    return original()
  })
  const open = vi.spyOn(claude, 'open')
  expect(await call(native.transfer, input, a)).toHaveProperty('reason', 'permission-required')
  expect(open).not.toHaveBeenCalled()
})
