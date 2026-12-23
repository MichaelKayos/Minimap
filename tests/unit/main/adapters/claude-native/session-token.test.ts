/**
 * Claude nativ nennt seiner Plattform die Session eines Turns (agenten-zugriff/15.1): Daran bindet
 * `withPrintSessionTokens` das Token je Session. Prüfen, Anmeldung und Prüfstart ohne Werkzeuge nennen keine Session
 * und bekommen darum kein Token.
 */
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { help, probe } from './test-protocol'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { cliCallsOver } from '@tests/fakes/cli-calls'

const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
const auth = {
  loggedIn: true,
  email: 'user@example.org',
  orgId: 'org',
  authMethod: 'claude.ai',
  apiProvider: 'firstParty',
  subscriptionType: 'pro'
}
const init = { type: 'system', subtype: 'init', session_id: sessionId, tools: [], mcp_servers: [] }
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Antwort' }
const line = (data: unknown) => JSON.stringify(data) + '\n'
const config = { cwd: '/repo', model: 'sonnet', effort: null, profile: 'read-only' }

it('ein Turn nennt der Plattform seine Session, Prüfungen und Anmeldung nennen keine', async () => {
  const print = vi.fn<Print>(async (args, _options, stdout) => {
    if (probe(args, stdout, '2.1.346', help)) return { exitCode: 0, stderr: '' }
    stdout(args.includes('auth') ? JSON.stringify(auth) : line(init) + line(result))
    return { exitCode: 0, stderr: '' }
  })
  const provider = nativeClaudeProvider(
    {
      id: 'linux',
      printClaude: print,
      claudeDir: () => '',
      managedSettingsDir: () => '',
      shellVariables: async () => ({})
    },
    { available: async () => true, permissions: async () => ({}) },
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    cliCallsOver(print)
  )
  const connected = await provider.connection()
  if (connected.state !== 'ready') throw new Error('nicht angemeldet')
  await provider.open(v.parse(nativeOpen, { sessionId, accountId: connected.accountId, cwd: '/repo' }), () => {})
  const start = v.parse(nativeStart, { sessionId, runId: 'eins', config, prompt: 'Hallo', references: [] })
  expect(await provider.start(start)).toEqual({ value: true })
  // Der zweite Turn nimmt die Session wieder auf (`--resume`) und nennt dieselbe.
  const second = v.parse(nativeStart, { ...start, runId: 'zwei' })
  await vi.waitFor(async () => expect(await provider.start(second)).toEqual({ value: true }))
  const isTurn = (args: readonly string[]) => args.includes('--session-id') || args.includes('--resume')
  const turns = print.mock.calls.filter(([args]) => isTurn(args))
  const others = print.mock.calls.filter(([args]) => !isTurn(args))
  expect(turns.map(([args]) => args.includes('--resume'))).toEqual([false, true])
  expect(turns.map(([, options]) => options.agentSession)).toEqual([sessionId, sessionId])
  expect(others.length).toBeGreaterThan(0)
  expect(others.every(([, options]) => options.agentSession === undefined)).toBe(true)
  provider.dispose()
})
