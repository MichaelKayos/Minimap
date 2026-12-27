/** Jede Anmeldung im Ordner des Kontos trägt den Chat, auch ohne Abo und ohne genanntes Konto (mehrere-konten/04, D14). */
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { claudeAccountId } from '@src/main/adapters/claude-account/account-id'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import { checkAccess, type Print } from '@src/main/adapters/claude-native/access'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { help, probe } from './test-protocol'

const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
const cwd = '/repo'
const subscription = {
  loggedIn: true,
  email: 'user@example.org',
  orgId: 'org',
  authMethod: 'claude.ai',
  apiProvider: 'firstParty',
  subscriptionType: 'pro'
}
const api = { loggedIn: true, authMethod: 'api_key', apiProvider: 'firstParty', apiKeySource: '/login managed key' }
const request = v.parse(nativeStart, {
  sessionId,
  runId: 'one',
  config: { cwd, model: 'sonnet', effort: null, profile: 'read-only' },
  prompt: 'Text',
  references: []
})

function setup(initial: object) {
  let login = initial
  const exit = { exitCode: 0, stderr: '' }
  const print: Print = async (args, _options, stdout) => {
    if (probe(args, stdout, '2.1.346', help)) return exit
    const lines = args.includes('auth')
      ? [login]
      : [
          { type: 'system', subtype: 'init', session_id: sessionId, tools: [], mcp_servers: [] },
          { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Antwort' }
        ]
    for (const line of lines) stdout(JSON.stringify(line) + '\n')
    return exit
  }
  const platform = {
    id: 'linux',
    printClaude: print,
    claudeDir: () => '',
    managedSettingsDir: () => '',
    shellVariables: async () => ({})
  } as const
  const policy = { available: async () => true, permissions: async () => ({}) }
  const none = undefined
  const provider = nativeClaudeProvider(platform, policy, none, none, none, cliCallsOver(print))
  const events: NativeEvent[] = []
  async function connect() {
    const connected = await provider.connection()
    if (connected.state !== 'ready') throw new Error(connected.state)
    const { accountId } = connected
    const opened = await provider.open(v.parse(nativeOpen, { sessionId, accountId, cwd }), (event) =>
      events.push(event)
    )
    expect(opened).toHaveProperty('value')
    return connected
  }
  return { provider, connect, events, sign: (next: object) => (login = next) }
}

it.each([
  ['API-Schlüssel', api],
  ['apiKeyHelper', { ...api, authMethod: 'api_key_helper' }],
  ['Token', { ...api, authMethod: 'oauth_token' }],
  ['Bedrock', { loggedIn: true, authMethod: 'third_party', apiProvider: 'bedrock' }],
  ['Vertex', { loggedIn: true, authMethod: 'third_party', apiProvider: 'vertex' }],
  ['Console', { ...subscription, subscriptionType: null, orgId: null, email: null }]
])('%s: öffnet und startet mit einer festen gehashten Kennung', async (_name, login) => {
  const { provider, connect, events } = setup(login)
  const connected = await connect()
  expect(connected).toMatchObject({ subscription: false, accountId: expect.stringMatching(/^[a-f0-9]{64}$/) })
  expect(await provider.connection()).toEqual(connected)
  await provider.start(request)
  await vi.waitFor(() => expect(events.at(-1)?.kind).toBe('completed'))
  provider.dispose()
})

it('ein Abo behält seine Kennung; unter einer anderen Anmeldung läuft sein Chat nicht weiter', async () => {
  const { provider, connect, sign } = setup(subscription)
  expect(await connect()).toMatchObject({ subscription: true, accountId: claudeAccountId(subscription) })
  await provider.close(request.sessionId)
  sign(api)
  const accountId = claudeAccountId(subscription)
  const open = v.parse(nativeOpen, { sessionId, accountId, cwd })
  expect(await provider.open(open, () => {})).toEqual({ reason: 'wrong-account' })
  provider.dispose()
})

it('abgemeldet verlangt der Chat eine Anmeldung', async () => {
  expect(await setup({ loggedIn: false }).provider.connection()).toMatchObject({ state: 'sign-in-required' })
})

it.each([
  ['bekannt', undefined, { state: 'ready', accountId: 'bekannt' }],
  [undefined, 'eigen', { state: 'ready', accountId: 'eigen' }],
  ['bekannt', 'eigen', { state: 'ready', accountId: 'bekannt' }],
  [undefined, undefined, { state: 'unavailable', reason: 'timeout' }]
])('nicht lesbar gilt die zuletzt gelesene Kennung (%s, Chat an %s)', async (known, bound, expected) => {
  const calls = {
    ...cliCallsOver(async () => ({ reason: 'timeout' })),
    accountIds: () => ({ own: 'eigen', ...(known && { known }) })
  }
  const start = bound ? { accountId: bound } : undefined
  const signal = new AbortController().signal
  expect(await checkAccess(calls, async () => true, signal, cwd, start)).toMatchObject(expected)
})
