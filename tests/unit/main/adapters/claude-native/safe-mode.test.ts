/**
 * Abgesicherter Modus von Claude Code für die Turns von Claude nativ (agenten-zugriff/11, Entscheidung vom
 * 2026-12-21): Vorgabe aus, dann ohne `--safe-mode` und mit dem Server `minimap`; an, dann mit `--safe-mode`, ohne
 * `minimap` (die CLI ließe ihn ohnehin weg) und ohne Meldung über sein Fehlen.
 */
import { help, probe } from './test-protocol'
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import type { SessionAgentApi } from '@src/shared/agent-api/session-server'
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
const exit = { exitCode: 0, stderr: '' }
const cwd = '/repo'
const config = { cwd, model: 'sonnet', effort: null, profile: 'read-only' }
const line = (data: unknown) => JSON.stringify(data) + '\n'
const request = v.parse(nativeStart, { sessionId, runId: 'one', config, prompt: 'Text', references: [] })
const server = { command: '/opt/Minimap/minimap', args: ['--minimap-mcp-server=minimap'] }

function setup(safeMode: boolean, text = help) {
  const turns: string[][] = []
  const print = vi.fn<Print>(async (args, _options, stdout) => {
    if (probe(args, stdout, '2.1.353', text)) return exit
    if (args.includes('auth')) {
      stdout(JSON.stringify(auth))
      return exit
    }
    turns.push([...args])
    stdout(line(init) + line(result))
    return exit
  })
  const missing = vi.fn()
  const agentApi: SessionAgentApi = { server, enabled: () => true, missing }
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
    agentApi,
    () => safeMode,
    cliCallsOver(print)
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
  return { provider, print, turns, missing, turn }
}

const mcpConfig = (args: string[]) => JSON.parse(args[args.indexOf('--mcp-config') + 1]!)

it('startet die Turns ohne die Option ohne --safe-mode und mit dem Server minimap', async () => {
  const { provider, turns, missing, turn } = setup(false)
  expect(await turn()).toEqual({ value: true })
  const [args] = turns
  expect(args).not.toContain('--safe-mode')
  expect(args).toEqual(expect.arrayContaining(['--setting-sources', '--strict-mcp-config']))
  expect(Object.keys(mcpConfig(args!).mcpServers)).toEqual(['minimap'])
  // Fehlt minimap im init, steht es wie bisher im Protokoll.
  await vi.waitFor(() => expect(missing).toHaveBeenCalledOnce())
  provider.dispose()
})

it('startet die Turns mit der Option im abgesicherten Modus, ohne minimap und ohne Meldung über sein Fehlen', async () => {
  const { provider, turns, missing, turn } = setup(true)
  expect(await turn()).toEqual({ value: true })
  const [args] = turns
  expect(args).toEqual(expect.arrayContaining(['--safe-mode', '--setting-sources', '--strict-mcp-config']))
  expect(mcpConfig(args!)).toEqual({ mcpServers: {} })
  expect(missing).not.toHaveBeenCalled()
  provider.dispose()
})

it('Anmeldung und Versionsprüfung laufen ohne --safe-mode, gleich wie die Option steht', async () => {
  for (const safeMode of [false, true]) {
    const { provider, print, turn } = setup(safeMode)
    await turn()
    const others = print.mock.calls.map(([args]) => args).filter((args) => !args.includes('-p'))
    expect(others.length).toBeGreaterThan(0)
    for (const args of others) expect(args).not.toContain('--safe-mode')
    provider.dispose()
  }
})

it('verlangt --safe-mode in der Hilfe der CLI nur, wenn die Option an ist', async () => {
  const without = help.replace('--safe-mode ', '')
  expect(await setup(false, without).provider.inspectRuntime?.()).toMatchObject({ protocol: 'approval' })
  const on = setup(true, without)
  expect(await on.provider.inspectRuntime?.()).toMatchObject({ protocol: 'blocked', reason: 'incompatible' })
})
