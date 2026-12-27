/**
 * Fähigkeit „Interaktionen“ des nativen Claude-Adapters (agent-driven-interactions/10, agenten-zugriff/27): Sie folgt
 * daraus, dass der Turn den Server `minimap` mit den Operationen der Interaktionsseiten hat; erst ein init mit ihnen
 * bestätigt sie. Protokollierte Testnachrichten, kein echter Account.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import type { SessionAgentApi } from '@src/shared/agent-api/session-server'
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
const minimapWith = (...names: string[]) => ({
  ...init,
  tools: [...readTools, ...names.map((name) => `mcp__minimap__${name}`)],
  mcp_servers: [{ name: 'minimap', status: 'connected' }]
})
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Fertig' }
const exit = { exitCode: 0, stderr: '' }
const server = { command: '/app/minimap', args: ['--minimap-mcp-server=minimap'] }
const line = (data: unknown) => JSON.stringify(data) + '\n'
function provider(interactions: SessionAgentApi['interactions'], ...lines: object[]) {
  const print = vi.fn<Print>(async (args, _options, stdout) => {
    if (probe(args, stdout, '2.1.346', help)) return exit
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
    { server, enabled: () => true, ...(interactions && { interactions }) },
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

describe('Fähigkeit Interaktionen', () => {
  it('eine Agenten-API ohne Interaktionsseiten: nicht unterstützt', async () => {
    const { feature, native } = provider(undefined, init, result)
    expect(await feature()).toBe('unsupported')
    native.dispose()
  })

  it('unbestätigt, bis ein init ihre Operationen am Server nennt, dann bestätigt', async () => {
    const { feature, run, native } = provider(() => true, minimapWith('view_show', 'interactions_create'), result)
    expect(await feature()).toBe('unconfirmed')
    expect(await run()).toEqual({ value: true })
    expect(await feature()).toBe('confirmed')
    native.dispose()
  })

  it.each([
    ['ohne Server', init],
    ['mit dem Server ohne ihre Operationen', minimapWith('view_show')],
    ['mit einem Server, der nicht verbunden ist', { ...init, mcp_servers: [{ name: 'minimap', status: 'failed' }] }]
  ])('ein init %s: Der Turn läuft weiter, die Fähigkeit gilt als nicht unterstützt', async (_name, message) => {
    const { feature, run, native } = provider(() => true, message, result)
    expect(await run()).toEqual({ value: true })
    expect(await feature()).toBe('unsupported')
    native.dispose()
  })

  it('ein fremder Server im init bestätigt nichts und beendet den Turn', async () => {
    const foreign = {
      ...init,
      tools: [...readTools, 'mcp__fremd__interactions_create'],
      mcp_servers: [{ name: 'fremd', status: 'connected' }]
    }
    const { feature, run, native } = provider(() => true, foreign, result)
    expect(await run()).toEqual({ reason: 'unclear' })
    expect(await feature()).toBe('unconfirmed')
    native.dispose()
  })

  it('sind sie für den Ordner aus, sagt ein init ohne sie nichts über die Fähigkeit', async () => {
    const { feature, run, native } = provider(() => false, minimapWith('view_show'), result)
    expect(await run()).toEqual({ value: true })
    expect(await feature()).toBe('unconfirmed')
    native.dispose()
  })
})
