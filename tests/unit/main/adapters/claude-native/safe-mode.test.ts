/**
 * Abgesicherter Modus von Claude Code für die Turns von Claude nativ (agenten-zugriff/11, 27): Vorgabe aus, dann ohne
 * `--safe-mode`; an, dann mit. Den Server `minimap` bekommt ein Turn in beiden Fällen, weil er über stdin kommt.
 */
import { help, probe } from './test-protocol'
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { claudeServersRequest, type SessionAgentApi } from '@src/shared/agent-api/session-server'
import { cliCallsOver, storedCallOverrides } from '@tests/fakes/cli-calls'

const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
const auth = {
  loggedIn: true,
  email: 'user@example.org',
  orgId: 'org',
  authMethod: 'claude.ai',
  apiProvider: 'firstParty',
  subscriptionType: 'pro'
}
const minimap = { name: 'minimap', status: 'connected' }
const init = { type: 'system', subtype: 'init', session_id: sessionId, tools: [], mcp_servers: [minimap] }
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Antwort' }
const exit = { exitCode: 0, stderr: '' }
const cwd = '/repo'
const config = { cwd, model: 'sonnet', effort: null, profile: 'read-only' }
const line = (data: unknown) => JSON.stringify(data) + '\n'
const request = v.parse(nativeStart, { sessionId, runId: 'one', config, prompt: 'Text', references: [] })
const server = { command: '/opt/Minimap/minimap', args: ['--minimap-mcp-server=minimap'] }

/** Wie der Zusammenbau: Abweichungen aus `cli-calls.json`, der Schalter liest dieselben. */
function setup(safeMode: boolean, text = help) {
  const overrides = storedCallOverrides()
  overrides.setSafeMode(safeMode)
  const turns: string[][] = []
  const inputs: string[] = []
  const print = vi.fn<Print>(async (args, { stdin }, stdout) => {
    if (probe(args, stdout, '2.1.353', text)) return exit
    if (args.includes('auth')) {
      stdout(JSON.stringify(auth))
      return exit
    }
    turns.push([...args])
    inputs.push(stdin)
    stdout(line(init) + line(result))
    return exit
  })
  const agentApi: SessionAgentApi = { server, enabled: () => true }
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
    agentApi,
    cliCallsOver(print, undefined, overrides.of)
  )
  async function turn() {
    const connected = await provider.connection()
    if (connected.state !== 'ready') throw new Error()
    const opened = await provider.open(
      v.parse(nativeOpen, { sessionId, accountId: connected.accountId, cwd }),
      () => {}
    )
    expect(opened).toMatchObject({ value: { sessionId } })
    const started = await provider.start(request)
    await vi.waitFor(() => expect(turns).toHaveLength(1))
    return started
  }
  return { provider, print, turns, inputs, turn }
}

it.each([false, true])('startet die Turns mit dem Server minimap, abgesicherter Modus: %s', async (safeMode) => {
  const { provider, turns, inputs, turn } = setup(safeMode)
  expect(await turn()).toEqual({ value: true })
  const args = turns[0]!
  expect(args.filter((arg) => arg === '--safe-mode')).toHaveLength(safeMode ? 1 : 0)
  expect(args).toEqual(expect.arrayContaining(['--setting-sources', '--strict-mcp-config']))
  expect(args[args.indexOf('--mcp-config') + 1]).toBe('{"mcpServers":{}}')
  expect(inputs[0]!.split('\n')[0]).toBe(claudeServersRequest(server))
  provider.dispose()
})

it('Anmeldung und Versionsprüfung nehmen --safe-mode mit derselben Option (Q29)', async () => {
  for (const safeMode of [false, true]) {
    const { provider, print, turn } = setup(safeMode)
    await turn()
    const others = print.mock.calls.map(([args]) => args).filter((args) => !args.includes('-p'))
    expect(others.length).toBeGreaterThan(0)
    for (const args of others) expect(args.includes('--safe-mode')).toBe(safeMode)
    provider.dispose()
  }
})

it('verlangt --safe-mode in der Hilfe der CLI nur, wenn die Option an ist', async () => {
  const without = help.replace('--safe-mode ', '')
  expect(await setup(false, without).provider.inspectRuntime?.()).toMatchObject({ protocol: 'approval' })
  const on = setup(true, without)
  expect(await on.provider.inspectRuntime?.()).toMatchObject({ protocol: 'blocked', reason: 'incompatible' })
})
