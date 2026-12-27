import { it, expect, vi } from 'vitest'
import { parse, is } from 'valibot'
import { extensions } from '@src/shared/contract/extensions'
import { native } from '@src/shared/contract/native'
import { extensionArguments } from '@src/shared/sessions/extension-arguments'
import { nativeCapabilities } from '@src/shared/sessions/native-provider'
import { absolutePath } from '@src/shared/brands'
import { routeHarness } from '@tests/support/route-harness'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { NativeExtensions } from '@src/main/ports/native-extensions'
import { routeNative } from '@src/main/ipc/routes/native'
import { setup } from './native-harness'

async function open() {
  const permissions = vi.fn(() => true)
  const { sessions, scopes, a, b, claude } = setup('complete', undefined, permissions)
  const caps = parse(nativeCapabilities, {
    version: '1',
    models: [{ id: 'm', efforts: [], defaultEffort: null }],
    profiles: ['read-only', 'approval'],
    features: {
      stream: 'confirmed',
      sandbox: 'confirmed',
      'command-approval': 'confirmed',
      'file-approval': 'confirmed'
    }
  })
  vi.spyOn(claude, 'capabilities').mockResolvedValue({ value: caps })
  const command = { fingerprint: 'internal', command: 'http://127.0.0.1:8888/mcp', transport: 'http' as const }
  const inspect = vi.fn<NativeExtensions['inspect']>().mockResolvedValue(command)
  const execute = vi
    .fn<NativeExtensions['execute']>()
    .mockImplementation(async ({ call }) =>
      call
        ? { text: 'OK', partial: false, failed: false }
        : { tools: [{ name: 'report', description: 'D', input: 'x' }], digest: 'bound', partial: false }
    )
  const registry = { environmentOf: () => ({ name: 'Test', path: absolutePath('/root') }) }
  const { call } = routeHarness<Page>((router) =>
    routeNative(router, sessions, registry, scopes.scopeOf, undefined, undefined, undefined, { inspect, execute })
  )
  const opened = await call(native.open, { providerId: 'claude', folder: 'root' }, a)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  await call(native.snapshot, sessionId, a)
  const target = { name: 'local', model: 'm', location: '.mcp.json', source: 'project', version: 'a' } as const
  const first = { sessionId, target, action: 'inspect' } as const
  async function review() {
    const initial = await call(extensions.execute, first, a)
    if ('reason' in initial || initial.kind !== 'setup') throw Error('Keine Freigabe')
    return initial
  }
  const list = (token: string) => call(extensions.execute, { sessionId, action: 'list', token, confirmed: true }, a)
  return { call, a, b, first, claude, review, list, permissions, execute, sessions, scopes, sessionId }
}

it('trennt Serverstart und genauen Werkzeugaufruf in einmalige Bestätigungen', async () => {
  const { review, execute, list, call, a, b, sessionId } = await open()
  const first = await review()
  expect(execute).not.toHaveBeenCalled()
  expect(first).not.toHaveProperty('fingerprint')
  expect(await call(extensions.execute, { sessionId, token: first.token, action: 'list', confirmed: true }, b)).toEqual(
    { reason: 'denied' }
  )
  const catalog = await list(first.token)
  if ('reason' in catalog || catalog.kind !== 'catalog') throw Error('Kein Katalog')
  expect(await list(first.token)).toEqual({ reason: 'changed' })
  const choose = { action: 'review', sessionId, token: catalog.token, tool: 'report', json: '{ "x": 1 }' } as const
  expect(await call(extensions.execute, { ...choose, json: '{"password":"abc"}' }, a)).toEqual({ reason: 'invalid' })
  const proposal = await call(extensions.execute, choose, a)
  if ('reason' in proposal || proposal.kind !== 'confirmation') throw Error('Keine Prüfung')
  expect(proposal.json).toBe('{"x":1}')
  expect(execute).toHaveBeenCalledOnce()
  const run = { action: 'call', sessionId, token: proposal.token, confirmed: true } as const
  expect(is(extensions.execute.input, { ...run, tool: 'other' })).toBe(false)
  expect(is(extensions.execute.input, { ...run, confirmed: false })).toBe(false)
  expect(await call(extensions.execute, run, a)).toEqual({
    kind: 'output',
    tool: 'report',
    text: 'OK',
    failed: false,
    partial: false
  })
  expect(execute).toHaveBeenLastCalledWith(
    expect.objectContaining({
      call: { name: 'report', json: '{"x":1}', digest: 'bound' },
      provider: 'claude',
      cwd: '/root'
    })
  )
  expect(await call(extensions.execute, run, a)).toEqual({ reason: 'changed' })
  expect(execute).toHaveBeenCalledTimes(2)
})
it('sperrt nach Widerruf, Abmeldung und Ablauf der Freigabe', async () => {
  const { permissions, claude, review, list, execute } = await open()
  const first = await review()
  permissions.mockReturnValue(false)
  expect(await list(first.token)).toEqual({ reason: 'denied' })
  permissions.mockReturnValue(true)
  const second = await review()
  await claude.signOut()
  expect(await list(second.token)).toEqual({ reason: 'denied' })
  await claude.signIn()
  const third = await review()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 120001)
  try {
    expect(await list(third.token)).toEqual({ reason: 'changed' })
  } finally {
    clock.mockRestore()
  }
  expect(execute).not.toHaveBeenCalled()
})
it('bricht beim Schließen des Fensters ab und gibt parallelen Starts keinen Zugriff', async () => {
  const { review, execute, list, call, a, first, scopes } = await open()
  const initial = await review()
  let abort: AbortSignal | undefined
  execute.mockImplementationOnce(
    async (input) =>
      new Promise((resolve) => {
        abort = input.signal
        abort.addEventListener('abort', () => resolve({ reason: 'canceled' }))
      })
  )
  const active = list(initial.token)
  await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce())
  expect(await call(extensions.execute, first, a)).toEqual({ reason: 'busy' })
  scopes.endScopeOf(a)
  expect(abort?.aborted).toBe(true)
  expect(await active).toHaveProperty('reason')
})
it('bindet eine Freigabe an den bisherigen Gesprächsstand', async () => {
  const { sessionId, review, list, call, a, execute } = await open()
  const proposal = await review()
  await call(
    native.start,
    {
      sessionId,
      commandId: 'new',
      prompt: 'Test',
      options: { model: 'm', profile: 'read-only', effort: null },
      references: []
    },
    a
  )
  expect(await list(proposal.token)).toEqual({ reason: 'changed' })
  expect(execute).not.toHaveBeenCalled()
})
it('übernimmt nur reine JSON-Objekte ohne Anmeldedaten oder ausführbare Schlüsselnamen', () => {
  for (const value of [
    '[]',
    'null',
    'Text {}',
    '{"token":"abc"}',
    '{"authorization":"x"}',
    '{"x":{"__proto__":{}}}',
    '{"data":["Bearer abc"]}',
    '{"a":1e999}',
    '{"secret":"abc"}',
    'x'.repeat(8193)
  ])
    expect(extensionArguments(value)).toBeUndefined()
  expect(extensionArguments('{"x": [1,true,null]}')).toBe('{"x":[1,true,null]}')
})
