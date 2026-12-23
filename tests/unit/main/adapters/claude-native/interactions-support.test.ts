/**
 * Fähigkeit „Interaktionen“ des nativen Claude-Adapters (agent-driven-interactions/10, Befund aus Ticket 05):
 * `--allowedTools` in `--help` allein heißt nur „vielleicht“; erst ein init mit dem Server bestätigt sie. Ein
 * vorbereiteter Lauf, dessen init keinen Server zeigt, oder eine abgelehnte Steueranfrage `mcp_set_servers`
 * bleiben nicht mehr still: Sie gehen an `report` des vorbereiteten Laufs, und die Fähigkeit gilt als nicht
 * unterstützt. Protokollierte Testnachrichten, kein echter Account.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import type { InteractionLaunch, PreparedInteractions } from '@src/main/ports/interaction-launch'
import { INTERACTION_TOOL_NAMES, interactionsMcpServers } from '@src/shared/interactions/mcp'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { nativeSessionId } from '@src/shared/sessions/native-values'
import { help, probe } from './test-protocol'
import { cliCallsOver } from '@tests/fakes/cli-calls'

const sessionId = v.parse(nativeSessionId, 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072')
const cwd = '/repo'
const config = { cwd, model: 'default', effort: null, profile: 'read-only' }
const request = v.parse(nativeStart, { sessionId, runId: 'lauf-1', config, prompt: 'Frage', references: [] })
const readTools = ['Read', 'Glob', 'Grep', 'AskUserQuestion']
const init = { type: 'system', subtype: 'init', session_id: sessionId, tools: readTools, mcp_servers: [] }
const withServer = {
  ...init,
  tools: [...readTools, ...INTERACTION_TOOL_NAMES],
  mcp_servers: [{ name: 'minimap-interactions', status: 'connected' }]
}
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Fertig' }
const refusedReply = {
  type: 'control_response',
  response: { subtype: 'error', request_id: 'minimap-interactions', error: 'unknown subtype' }
}
const acceptedReply = { type: 'control_response', response: { subtype: 'success', request_id: 'minimap-interactions' } }
const exit = { exitCode: 0, stderr: '' }
const line = (data: unknown) => JSON.stringify(data) + '\n'
const servers = interactionsMcpServers(
  { command: '/app/minimap', args: ['--minimap-mcp-server=interactions'], env: {} },
  'pipe-1',
  'token-1'
)

function provider(text: string, launch: InteractionLaunch | undefined, lines: object[]) {
  const print = vi.fn<Print>(async (args, _options, stdout) => {
    if (probe(args, stdout, '2.1.346', text)) return exit
    if (args.includes('auth')) {
      stdout(
        JSON.stringify({
          loggedIn: true,
          email: 'a@example.org',
          orgId: 'o',
          authMethod: 'claude.ai',
          apiProvider: 'firstParty',
          subscriptionType: 'pro'
        })
      )
      return exit
    }
    stdout(lines.map(line).join(''))
    return exit
  })
  const host = {
    id: 'linux' as const,
    printClaude: print,
    claudeDir: () => '',
    managedSettingsDir: () => '',
    shellVariables: async () => ({})
  }
  const native = nativeClaudeProvider(
    host,
    { available: async () => true, permissions: async () => ({}) },
    undefined,
    undefined,
    launch,
    undefined,
    undefined,
    // Der Startdienst über demselben Ersatz (cli-aufrufe/02): ohne ihn keine Turns.
    cliCallsOver(print)
  )
  async function run() {
    const connected = await native.connection()
    if (connected.state !== 'ready') throw new Error('nicht bereit')
    const open = v.parse(nativeOpen, { sessionId, accountId: connected.accountId, cwd })
    await native.open(open, () => undefined)
    return native.start(request)
  }
  async function feature() {
    const capabilities = await native.capabilities()
    return 'value' in capabilities ? capabilities.value.features.interactions : capabilities.reason
  }
  return { run, native, feature }
}

function launchWith(report: NonNullable<PreparedInteractions['report']>): InteractionLaunch {
  const prepared = { servers, release: async () => {}, report }
  return { prepare: async () => prepared }
}

describe('Fähigkeit Interaktionen', () => {
  it('ohne --allowedTools in --help: nicht unterstützt', async () => {
    const { feature, native } = provider(help, { prepare: async () => undefined }, [init, result])
    expect(await feature()).toBe('unsupported')
    native.dispose()
  })

  it('mit --allowedTools unbestätigt, bis ein init den Server nennt, dann bestätigt', async () => {
    const report = vi.fn()
    const { feature, run, native } = provider(`${help} --allowedTools`, launchWith(report), [
      acceptedReply,
      withServer,
      result
    ])
    expect(await feature()).toBe('unconfirmed')
    expect(await run()).toEqual({ value: true })
    expect(report).toHaveBeenCalledExactlyOnceWith('connected')
    expect(await feature()).toBe('confirmed')
    native.dispose()
  })

  it('ein vorbereiteter Lauf ohne Server im init läuft weiter, meldet es aber und gilt als nicht unterstützt', async () => {
    const report = vi.fn()
    const { feature, run, native } = provider(`${help} --allowedTools`, launchWith(report), [init, result])
    expect(await run()).toEqual({ value: true })
    expect(report).toHaveBeenCalledExactlyOnceWith('missing')
    expect(await feature()).toBe('unsupported')
    native.dispose()
  })

  it('ein Server, den das init nicht als verbunden nennt, zählt als fehlend', async () => {
    const report = vi.fn()
    const failed = { ...init, mcp_servers: [{ name: 'minimap-interactions', status: 'failed' }] }
    const { run, native } = provider(`${help} --allowedTools`, launchWith(report), [failed, result])
    expect(await run()).toEqual({ value: true })
    expect(report).toHaveBeenCalledExactlyOnceWith('missing')
    native.dispose()
  })

  it('eine abgelehnte Steueranfrage mcp_set_servers wird gelesen und gemeldet', async () => {
    const report = vi.fn()
    const { feature, run, native } = provider(`${help} --allowedTools`, launchWith(report), [
      refusedReply,
      init,
      result
    ])
    expect(await run()).toEqual({ value: true })
    expect(report.mock.calls).toEqual([['refused'], ['missing']])
    expect(await feature()).toBe('unsupported')
    native.dispose()
  })

  it('ohne vorbereiteten Lauf meldet das init nichts', async () => {
    const report = vi.fn()
    const { run, native } = provider(`${help} --allowedTools`, { prepare: async () => undefined }, [init, result])
    expect(await run()).toEqual({ value: true })
    expect(report).not.toHaveBeenCalled()
    native.dispose()
  })
})
