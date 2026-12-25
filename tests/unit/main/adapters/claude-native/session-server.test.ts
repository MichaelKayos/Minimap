/**
 * Der Server `minimap` in den Turns von Claude nativ (agenten-zugriff/11, 27): Er kommt als erste Zeile über stdin
 * (`mcp_set_servers`), denn `--safe-mode` lässt Server aus `--mcp-config` weg; `--strict-mcp-config` mit leerer Liste
 * hält fremde Server fern. Das init gilt nur mit ihm und den Werkzeugen der Agenten-API. Protokollierte
 * Testnachrichten, kein echter Account.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { claudeServersRequest, type SessionAgentApi } from '@src/shared/agent-api/session-server'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { nativeSessionId, tool } from '@src/shared/sessions/native-values'
import { help, probe } from './test-protocol'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { printArgs } from '@tests/fakes/print-args'

const sessionId = v.parse(nativeSessionId, 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072')
const cwd = '/repo'
const config = { cwd, model: 'default', effort: null, profile: 'read-only' }
const request = v.parse(nativeStart, { sessionId, runId: 'lauf-1', config, prompt: 'Frage', references: [] })
const minimap = { name: 'minimap', status: 'connected' }
const server = { command: '/app/minimap', args: ['--minimap-mcp-server=minimap'] }
const readTools = ['Read', 'Glob', 'Grep', 'AskUserQuestion']
const init = { type: 'system', subtype: 'init', session_id: sessionId, tools: readTools, mcp_servers: [] }
const INTERACTIONS_TOOL = 'mcp__minimap__interactions_create'
const tools = [...readTools, 'mcp__minimap__view_show', INTERACTIONS_TOOL]
const withServer = { ...init, tools, mcp_servers: [minimap] }
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Fertig' }
const exit = { exitCode: 0, stderr: '' }
const line = (data: unknown) => JSON.stringify(data) + '\n'
describe('printArgs', () => {
  it('ohne Server: leere MCP-Liste und keine Freigabe für seine Werkzeuge', () => {
    expect(printArgs(request, false)).toEqual([
      '--setting-sources',
      '',
      '--restricted',
      '-p',
      '--verbose',
      '--input-format',
      'stream-json',
      '--output-format',
      'stream-json',
      '--include-partial-messages',
      '--tools',
      'Read,Glob,Grep,AskUserQuestion',
      '--disallowedTools',
      'Bash,Edit,Write',
      '--disable-slash-commands',
      '--permission-prompt-tool',
      'stdio',
      '--permission-mode',
      'default',
      '--strict-mcp-config',
      '--mcp-config',
      '{"mcpServers":{}}',
      '--no-chrome',
      '--settings',
      JSON.stringify({
        disableAllHooks: true,
        autoMemoryEnabled: false,
        env: { CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR: '1', CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1' },
        permissions: {
          blockReadsOutsideWorkingDirectories: true,
          blockWritesOutsideWorkingDirectories: true,
          ask: [],
          deny: ['Bash', 'Edit', 'Write']
        }
      }),
      '--session-id',
      sessionId
    ])
  })

  it('die werkzeuglose Review bekommt den Server nie', () => {
    expect(printArgs(request, false, true, server)).toEqual(printArgs(request, false, true))
  })

  it('mit Server dieselbe leere MCP-Liste; neu ist nur die eine Freigabe in den Einstellungen', () => {
    const plain = printArgs(request, true)
    const args = printArgs(request, true, false, server)
    const at = args.indexOf('--settings') + 1
    expect(args.toSpliced(at, 1)).toEqual(plain.toSpliced(at, 1))
    const { permissions, ...rest } = JSON.parse(args[at]!)
    const { permissions: before, ...others } = JSON.parse(plain[at]!)
    expect(rest).toEqual(others)
    expect(permissions).toEqual({ ...before, allow: ['mcp__minimap__*'] })
    expect(args).not.toContain('--allowedTools')
  })

  it('der Server kommt als Steueranfrage mcp_set_servers, nur mit diesem Eintrag und ohne Umgebung', () => {
    const text = claudeServersRequest(server)
    expect(text).not.toContain('\n')
    expect(JSON.parse(text)).toEqual({
      type: 'control_request',
      request_id: 'minimap',
      request: { subtype: 'mcp_set_servers', servers: { minimap: { type: 'stdio', ...server } } }
    })
  })
})

function output(agentApi: boolean, interactions = false) {
  const calls: v.InferOutput<typeof tool>[] = []
  const [initialized, stop, serverMissing, interactionsSeen] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()]
  const read = readOutput(sessionId, vi.fn(), stop, {
    ...{ profile: 'read-only', agentApi, interactions, initialized, serverMissing, interactionsSeen },
    control: vi.fn(),
    activity: (item) => calls.push(v.parse(tool, item))
  })
  const write = (...items: unknown[]) => items.forEach((item) => read.read(line(item)))
  return { read, calls, initialized, stop, serverMissing, interactionsSeen, write }
}

describe('Prüfung beim init', () => {
  it('nimmt genau den Server und seine Werkzeuge an und zeigt von einem Aufruf nur den Namen', () => {
    const { write, read, calls, initialized, serverMissing } = output(true)
    const use = { type: 'tool_use', id: 't1', name: INTERACTIONS_TOOL, input: { interactionId: 'geheim' } }
    write(withServer, { session_id: sessionId, type: 'assistant', message: { content: [use] } })
    write({
      session_id: sessionId,
      type: 'user',
      message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'x' }] }
    })
    write(result)
    expect(initialized).toHaveBeenCalledOnce()
    expect(serverMissing).not.toHaveBeenCalled()
    expect(calls.map(({ action, target, status }) => ({ action, target, status }))).toEqual([
      { action: 'other', target: INTERACTIONS_TOOL, status: 'running' },
      { action: 'other', target: INTERACTIONS_TOOL, status: 'completed' }
    ])
    expect(JSON.stringify(calls)).not.toContain('geheim')
    expect(read.end(exit)).toEqual({ kind: 'completed' })
  })

  it('ein Werkzeug des Servers, das erst nach dem init dazukam, ist erlaubt', () => {
    const { write, read } = output(true)
    const use = { type: 'tool_use', id: 't1', name: INTERACTIONS_TOOL, input: {} }
    write({ ...withServer, tools: [...readTools, 'mcp__minimap__view_show'] })
    write({ session_id: sessionId, type: 'assistant', message: { content: [use] } })
    write({
      session_id: sessionId,
      type: 'user',
      message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'x' }] }
    })
    write(result)
    expect(read.end(exit)).toEqual({ kind: 'completed' })
  })

  it.each([
    ['ohne Server im init', init],
    ['mit einem nicht verbundenen', { ...init, mcp_servers: [{ name: 'minimap', status: 'failed' }] }]
  ])('%s läuft der Turn weiter und meldet das Fehlen', (_name, message) => {
    const { write, initialized, serverMissing, interactionsSeen } = output(true, true)
    write(message)
    expect(initialized).toHaveBeenCalledOnce()
    expect(serverMissing).toHaveBeenCalledOnce()
    expect(interactionsSeen).toHaveBeenCalledExactlyOnceWith('missing')
  })

  it('die Interaktionsseiten gelten als da, wenn der Server ihre Werkzeuge nennt; gefragt nur, wenn sie an sind', () => {
    const on = output(true, true)
    on.write(withServer)
    expect(on.interactionsSeen).toHaveBeenCalledExactlyOnceWith('connected')
    const none = output(true, true)
    none.write({ ...withServer, tools: [...readTools, 'mcp__minimap__view_show'] })
    expect(none.interactionsSeen).toHaveBeenCalledExactlyOnceWith('missing')
    const off = output(true)
    off.write(withServer)
    expect(off.interactionsSeen).not.toHaveBeenCalled()
  })

  it.each([
    ['fremder Server', { mcp_servers: [{ name: 'fremd', status: 'connected' }] }],
    ['zweiter Server', { mcp_servers: [minimap, { name: 'fremd' }] }],
    ['doppelter Server', { mcp_servers: [minimap, minimap] }],
    ['Server ohne Namen', { mcp_servers: [{ status: 'connected' }] }],
    ['früherer eigener Server', { mcp_servers: [{ name: 'minimap-interactions', status: 'connected' }] }],
    ['unbekanntes Werkzeug des Servers', { tools: [...tools, 'mcp__minimap__delete_everything'] }],
    ['Werkzeug eines fremden Servers', { tools: [...tools, 'mcp__fremd__lesen'] }],
    ['Werkzeuge ohne Server', { mcp_servers: [] }],
    ['schreibendes Werkzeug', { tools: [...tools, 'Bash'] }]
  ])('verweigert mit Server: %s', (_name, patch) => {
    const { write, read, initialized, stop } = output(true)
    write({ ...withServer, ...patch }, result)
    expect(initialized).not.toHaveBeenCalled()
    expect(stop).toHaveBeenCalled()
    expect(read.end(exit)).toEqual({ kind: 'connection-lost' })
  })

  it('verweigert den Server und seine Werkzeuge in einem Turn, der ihn nicht bekam', () => {
    for (const data of [withServer, { ...init, mcp_servers: [minimap] }, { ...withServer, mcp_servers: [] }]) {
      const { write, initialized, stop } = output(false)
      write(data)
      expect(initialized).not.toHaveBeenCalled()
      expect(stop).toHaveBeenCalled()
    }
  })
})

describe('Laufzeit und Start', () => {
  function provider(agentApi: SessionAgentApi | undefined, initMessage: object, hang?: number) {
    const turns: string[][] = []
    const inputs: string[] = []
    const print = vi.fn<Print>(async (args, { signal, stdin }, stdout) => {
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
      turns.push([...args])
      inputs.push(stdin)
      if (hang === undefined) {
        stdout(line(initMessage) + line(result))
        return exit
      }
      // Eine Zahl: Das init kommt erst nach so vielen ms, wie beim langsamen Start des MCP-Prozesses.
      setTimeout(() => stdout(line(initMessage)), hang)
      return new Promise((done) => signal.addEventListener('abort', () => done({ reason: 'canceled' })))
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
      agentApi,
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
    return { run, turns, inputs, native }
  }

  const api = (on = true): SessionAgentApi => ({ server, enabled: () => on })

  it('ein Turn bekommt den Server als erste Zeile auf stdin, vor der Nachricht', async () => {
    const enabled = vi.fn(() => true)
    const { run, turns, inputs, native } = provider({ server, enabled }, withServer)
    expect(await run()).toEqual({ value: true })
    expect(enabled).toHaveBeenCalledWith(cwd)
    expect(turns).toEqual([printArgs(request, false, false, server)])
    const [first, second] = inputs[0]!.split('\n')
    expect(first).toBe(claudeServersRequest(server))
    expect(JSON.parse(second!)).toMatchObject({ type: 'user', session_id: sessionId })
    native.dispose()
  })

  it.each([
    ['Agenten-API für den Ordner aus', api(false)],
    ['ohne Agenten-API', undefined]
  ])('%s: kein Server auf stdin', async (_name, agentApi) => {
    const { run, turns, inputs, native } = provider(agentApi, init)
    expect(await run()).toEqual({ value: true })
    expect(turns).toEqual([printArgs(request, false)])
    expect(inputs[0]).not.toContain('control_request')
    native.dispose()
  })

  it('ein fremder Server im init beendet den Turn, ohne zweiten Start', async () => {
    const foreign = { ...withServer, mcp_servers: [{ name: 'fremd', status: 'connected' }] }
    const { run, turns, native } = provider(api(), foreign)
    expect(await run()).toEqual({ reason: 'unclear' })
    expect(turns).toHaveLength(1)
    native.dispose()
  })

  it.each([
    ['mit Server wartet der Start bis zu 90 s auf das init', true, { value: true }],
    ['ohne Server bricht er wie bisher nach 30 s ab', false, { reason: 'unclear' }]
  ])('%s (Ticket 05: der MCP-Prozess verzögert das init)', async (_name, withServerRun, expected) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const { run, native } = provider(api(withServerRun), withServerRun ? withServer : init, 60_000)
      const started = run()
      await vi.advanceTimersByTimeAsync(61_000)
      expect(await started).toEqual(expected)
      native.dispose()
    } finally {
      vi.useRealTimers()
    }
  })
})
