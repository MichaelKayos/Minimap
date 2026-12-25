/** Der Chat, wenn sein Konto im Projekt aus oder anders angemeldet ist (mehrere-konten/19, 20; D20, D22). */
import { parse } from 'valibot'
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { accountId, actionId, nativeRequestId } from '@src/shared/sessions/native-values'
import type { ProviderUse } from '@src/shared/sessions/provider-policy'
import type { NativeSnapshot } from '@src/shared/sessions/native-session'
import { createSessionOwnership } from '@src/main/providers'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'

const root = absolutePath('/a')
const login = (name: string) => parse(accountId, name)

/** Ein Anbieter, dessen Anmeldung der Test wechselt; der Chat beginnt mit `local`. */
async function setup(mode: 'question' | 'wait' | 'complete' = 'complete') {
  const data = nativeAppData()
  const state = { on: true, account: login('local') }
  const uses: ProviderUse[] = []
  const allows = (_root: string, use: ProviderUse) => {
    uses.push(use)
    return state.on || !!use.existing
  }
  function app() {
    const provider = fakeNativeProvider(mode)
    const { connection, open, resume } = provider
    provider.connection = async () => ({ ...(await connection()), accountId: state.account }) as never
    // Der Fake kennt nur `local`; hier gilt die Anmeldung des Tests.
    const as = async (reply: ReturnType<typeof open>, account: NativeSnapshot['accountId']) => {
      const got = await reply
      return 'value' in got ? { value: { ...got.value, accountId: account } } : got
    }
    provider.open = (input, emit) => as(open({ ...input, accountId: login('local') }, emit), input.accountId)
    provider.resume = (input, emit) => as(resume({ ...input, accountId: login('local') }, emit), input.accountId)
    const start = vi.spyOn(provider, 'start')
    const resumed = vi.spyOn(provider, 'resume')
    const extras = { accountStop: () => (state.on ? undefined : ('account-off' as const)) }
    const folders = fakeNativeFolders()
    const registry = testSessions(data, provider, folders, undefined, allows, createSessionOwnership(), [], extras)
    return { provider, registry, start, resumed }
  }
  const first = app()
  const opened = await first.registry.open(root)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const itemOf = (registry: typeof first.registry) => {
    const found = registry.find(root, sessionId)
    if ('reason' in found) throw Error(found.reason)
    return found.value
  }
  const draft = (commandId: string) => ({
    ...{ commandId, sessionId, prompt: 'Test', references: [] },
    options: { profile: 'read-only' as const, effort: null, model: 'm' }
  })
  return { ...first, app, itemOf, item: itemOf(first.registry), draft, state, sessionId, uses }
}

const off = { reason: 'account-off' }

it('sendet, setzt fort und öffnet nichts in einem ausgeschalteten Konto und nennt den Grund', async () => {
  const { item, draft, state, start, resumed, registry } = await setup()
  await item.start(draft('eins'))
  state.on = false
  expect(await item.start(draft('zwei'))).toEqual(off)
  expect(await registry.open(root)).toEqual(off)
  await item.close()
  expect(await item.resume()).toEqual(off)
  expect(await item.acceptLogin()).toEqual(off)
  expect(start).toHaveBeenCalledOnce()
  expect(resumed).not.toHaveBeenCalled()
  expect(item.entry.conversation.history).toHaveLength(1)
})

it('geht nach dem Einschalten ohne Neustart weiter', async () => {
  const { item, draft, state } = await setup()
  await item.close()
  state.on = false
  expect(await item.resume()).toEqual(off)
  state.on = true
  expect(await item.resume()).toHaveProperty('value')
  expect(await item.start(draft('eins'))).toHaveProperty('value')
})

it('lässt einen laufenden Auftrag normal enden: antworten geht, dazwischenrufen nicht', async () => {
  const { item, draft, state, sessionId } = await setup('question')
  await item.start(draft('eins'))
  state.on = false
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const { runId, pending } = item.snapshot
  expect(await item.steer({ sessionId, runId, text: 'Halt' })).toEqual(off)
  const { requestId, actionId: action, subject } = pending[0]!
  const ids = { requestId: parse(nativeRequestId, requestId), actionId: parse(actionId, action), subject }
  expect(await item.answer({ sessionId, runId, ...ids, decision: 'reply', text: 'Ja' })).toEqual({ value: true })
  expect(item.snapshot.phase).toBe('free')
})

it('sendet nach geänderter Anmeldung nichts, bis der Nutzer zustimmt, und behält die neue nach einem Neustart', async () => {
  const world = await setup()
  const { item, draft, state, start, resumed } = world
  await item.start(draft('eins'))
  state.account = login('neu')
  expect(await item.start(draft('zwei'))).toEqual({ reason: 'wrong-account' })
  expect(start).toHaveBeenCalledOnce()
  expect(resumed).not.toHaveBeenCalled()

  expect(await item.acceptLogin()).toMatchObject({ value: { snapshot: { phase: 'free', accountId: 'neu' } } })
  // Der Klick selbst sendet nichts.
  expect(start).toHaveBeenCalledOnce()
  expect(resumed.mock.lastCall![0]).toMatchObject({ accountId: 'neu' })
  expect(await item.start(draft('zwei'))).toHaveProperty('value')
  world.registry.dispose()

  const next = world.app()
  const again = world.itemOf(next.registry)
  expect(again.snapshot.accountId).toBe('neu')
  expect(await again.start(draft('drei'))).not.toEqual({ reason: 'wrong-account' })
})

it('fragt wieder, wenn der Anbieter den Thread mit der neuen Anmeldung nicht fortsetzt', async () => {
  const { item, state, provider } = await setup()
  state.account = login('neu')
  provider.resume = async () => ({ reason: 'session-not-found' })
  expect(await item.acceptLogin()).toEqual({ reason: 'session-not-found' })
  expect(item.snapshot).toMatchObject({ accountId: 'local', phase: 'ended' })
  expect(await item.resume()).toEqual({ reason: 'wrong-account' })
})

it('nimmt während eines Laufs keine neue Anmeldung an', async () => {
  const { item, draft, state } = await setup('wait')
  await item.start(draft('eins'))
  state.account = login('neu')
  expect(await item.acceptLogin()).toEqual({ reason: 'busy' })
  expect(item.snapshot).toMatchObject({ accountId: 'local', phase: 'active' })
})
