/** Ein nachgestellter Claude-Prozess für die Tests des nativen Anbieters. */
import { help, probe } from './test-protocol'
import { expect, vi } from 'vitest'
import * as v from 'valibot'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import type { CheckoutOwners } from '@src/main/ports/checkout-owners'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { nativeEvent, type NativeEvent } from '@src/shared/sessions/native-session'
import { cliCallsOver } from '@tests/fakes/cli-calls'

export const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
export const other = '09087ae4-2ea6-4102-a43f-235d0bbf9c23'
export const auth = {
  loggedIn: true,
  email: 'user@example.org',
  orgId: 'org',
  authMethod: 'claude.ai',
  apiProvider: 'firstParty',
  subscriptionType: 'pro'
}
export const init = { type: 'system', subtype: 'init', session_id: sessionId, tools: [], mcp_servers: [] }
export const delta = {
  type: 'stream_event',
  session_id: sessionId,
  event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Antwort' } }
}
export const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Antwort' }
export const exit = { exitCode: 0, stderr: '' }
export const cwd = '/repo'
export const config = { cwd, model: 'sonnet', effort: null, profile: 'read-only' }
export const line = (data: unknown) => JSON.stringify(data) + '\n'
export const request = v.parse(nativeStart, {
  sessionId,
  runId: 'one',
  config,
  prompt: 'Text\n--model other',
  references: []
})

export function setup(
  turn: Print = async (_args, _options, stdout) => {
    const stream = line(init) + line(delta) + JSON.stringify(result)
    stdout(stream.slice(0, 12))
    stdout(stream.slice(12))
    return exit
  },
  owners?: CheckoutOwners
) {
  let account: unknown = auth
  const cli = { version: '2.1.346', help, sealed: false }
  const print = vi.fn<Print>(async (args, options, stdout) => {
    if (probe(args, stdout, cli.version, cli.help + (cli.sealed ? ' --no-session-persistence' : '')))
      return { exitCode: 0, stderr: '' }
    if (!args.includes('auth')) return turn(args, options, stdout)
    stdout(JSON.stringify(account))
    return exit
  })
  const policy = { available: vi.fn(async () => true), permissions: async () => ({}) }
  const provider = nativeClaudeProvider(
    {
      id: 'linux',
      printClaude: print,
      claudeDir: () => '',
      managedSettingsDir: () => '',
      shellVariables: async () => ({})
    },
    policy,
    undefined,
    owners,
    undefined,
    // Eine andere Version oder Hilfe heißt: Das Programm wurde ausgetauscht (cli-aufrufe/49).
    cliCallsOver(print, () => JSON.stringify(cli))
  )
  const events: NativeEvent[] = []
  const emit = (event: NativeEvent) => events.push(v.parse(nativeEvent, event))
  async function connect() {
    const connected = await provider.connection()
    if (connected.state !== 'ready') throw new Error()
    const input = v.parse(nativeOpen, { sessionId, accountId: connected.accountId, cwd })
    expect(await provider.open(input, emit)).toMatchObject({
      value: { sessionId, providerId: 'claude', threadId: sessionId }
    })
    return input
  }
  return {
    provider,
    cli,
    connect,
    policy,
    print,
    events,
    emit,
    account: (value: unknown) => {
      account = value
    }
  }
}
export function reviewSetup(turn: Print) {
  const { provider, cli } = setup(turn)
  const signal = new AbortController().signal
  const allowed = vi.fn(() => true)
  cli.sealed = true
  const run = () =>
    provider.review!({ sessionId: request.sessionId, model: 'sonnet', prompt: 'Prüfen', allowed, signal })
  return { run, allowed, cli }
}
