/**
 * Version und Hilfe von Claude aus der Programmsuche (cli-aufrufe/49): Bei unverändertem Programm fragt eine zweite
 * Nachricht im Chat beide nicht neu; die Anmeldung prüft jeder Start.
 */
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { help, probe } from './test-protocol'

const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
const cwd = '/repo'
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

it('eine zweite Nachricht startet kein --version und kein --help, prüft aber die Anmeldung', async () => {
  const print = vi.fn<Print>(async (args, _options, stdout) => {
    if (probe(args, stdout, '2.1.353', help)) return { exitCode: 0, stderr: '' }
    stdout(args.includes('auth') ? JSON.stringify(auth) : JSON.stringify(init) + '\n' + JSON.stringify(result) + '\n')
    return { exitCode: 0, stderr: '' }
  })
  const started = (flag: string) => print.mock.calls.filter(([args]) => args.includes(flag)).length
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
    cliCallsOver(print)
  )
  const connected = await provider.connection()
  if (connected.state !== 'ready') throw new Error(connected.state)
  await provider.open(v.parse(nativeOpen, { sessionId, accountId: connected.accountId, cwd }), () => {})
  const config = { cwd, model: 'sonnet', effort: null, profile: 'read-only' }
  const send = async (runId: string) => {
    const message = v.parse(nativeStart, { sessionId, runId, config, prompt: 'Text', references: [] })
    // Der vorige Lauf endet erst nach seiner Ausgabe.
    await vi.waitFor(async () => expect(await provider.start(message)).toEqual({ value: true }))
  }
  await send('eins')
  expect([started('--version'), started('--help')]).toEqual([1, 1])
  const signIns = started('auth')
  await send('zwei')
  expect([started('--version'), started('--help')]).toEqual([1, 1])
  expect(started('auth')).toBeGreaterThan(signIns)
  provider.dispose()
})
