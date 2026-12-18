/**
 * Start und Initialisierung des nativen Claude-Adapters mit dem Server
 * `minimap-interactions` (agent-driven-interactions/02): ausgeschaltet
 * unverändert, eingeschaltet genau dieser Server und seine acht Werkzeuge,
 * fremde Server und Werkzeuge bleiben verboten, eine CLI ohne `--allowedTools`
 * bekommt keinen Server. Protokollierte Testnachrichten, kein echter Account.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { probeClaude } from '@src/main/adapters/claude-native/protocol'
import { printArgs } from '@src/main/adapters/claude-native/request'
import type { InteractionLaunch } from '@src/main/ports/interaction-launch'
import { INTERACTION_TOOL_NAMES } from '@src/shared/interactions/mcp'
import { absolutePath } from '@src/shared/brands'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { nativeSessionId, tool } from '@src/shared/sessions/native-values'
import { help, probe } from './test-protocol'

const sessionId = v.parse(nativeSessionId, 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072')
const cwd = '/repo'
const config = { cwd, model: 'default', effort: null, profile: 'read-only' }
const request = v.parse(nativeStart, { sessionId, runId: 'lauf-1', config, prompt: 'Frage', references: [] })
const server = { name: 'minimap-interactions', status: 'connected' }
const readTools = ['Read', 'Glob', 'Grep', 'AskUserQuestion']
const init = { type: 'system', subtype: 'init', session_id: sessionId, tools: readTools, mcp_servers: [] }
const withServer = { ...init, tools: [...readTools, ...INTERACTION_TOOL_NAMES], mcp_servers: [server] }
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Fertig' }
const exit = { exitCode: 0, stderr: '' }
const line = (data: unknown) => JSON.stringify(data) + '\n'
const helpWithAllowed = `${help} --allowedTools`

describe('printArgs', () => {
  it('ohne Interaktionen genau wie bisher: leere MCP-Liste, kein --allowedTools', () => {
    expect(printArgs(request, false, false, undefined)).toEqual(printArgs(request, false))
    expect(printArgs(request, false)).toEqual([
      '--safe-mode',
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

  it('die werkzeuglose Review bekommt den Server nie, auch mit Interaktionen', () => {
    expect(printArgs(request, false, true, { configPath: '/daten/run-lauf-1.json' })).toEqual(
      printArgs(request, false, true)
    )
  })

  it('mit Interaktionen die Datei und genau die acht Werkzeuge, sonst nichts anders', () => {
    const plain = printArgs(request, true)
    const args = printArgs(request, true, false, { configPath: '/daten/run-lauf-1.json' })
    const at = args.indexOf('--strict-mcp-config')
    expect(args.slice(at, at + 5 + INTERACTION_TOOL_NAMES.length)).toEqual([
      '--strict-mcp-config',
      '--mcp-config',
      '/daten/run-lauf-1.json',
      '--allowedTools',
      ...INTERACTION_TOOL_NAMES,
      '--no-chrome'
    ])
    const rest = [...args.slice(0, at), ...args.slice(at + 4 + INTERACTION_TOOL_NAMES.length)]
    expect(rest).toEqual([...plain.slice(0, at), ...plain.slice(at + 3)])
    expect(args.filter((arg) => arg.includes('mcpServers'))).toEqual([])
  })
})

function output(interactions: boolean | undefined) {
  const calls: v.InferOutput<typeof tool>[] = []
  const initialized = vi.fn()
  const stop = vi.fn()
  const read = readOutput(sessionId, vi.fn(), stop, {
    profile: 'read-only',
    ...(interactions !== undefined && { interactions }),
    initialized,
    control: vi.fn(),
    activity: (item) => calls.push(v.parse(tool, item))
  })
  return {
    read,
    calls,
    initialized,
    stop,
    write: (...items: unknown[]) => items.forEach((item) => read.read(line(item)))
  }
}

describe('Prüfung beim init', () => {
  it('nimmt mit Interaktionen genau den Server und seine Werkzeuge an und zeigt nur den Namen', () => {
    const { write, read, calls, initialized } = output(true)
    const use = { type: 'tool_use', id: 't1', name: INTERACTION_TOOL_NAMES[3], input: { interactionId: 'geheim' } }
    write(withServer, { session_id: sessionId, type: 'assistant', message: { content: [use] } })
    write({
      session_id: sessionId,
      type: 'user',
      message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'x' }] }
    })
    write(result)
    expect(initialized).toHaveBeenCalledOnce()
    expect(calls.map(({ action, target, status }) => ({ action, target, status }))).toEqual([
      { action: 'other', target: 'mcp__minimap-interactions__wait_for_response', status: 'running' },
      { action: 'other', target: 'mcp__minimap-interactions__wait_for_response', status: 'completed' }
    ])
    expect(JSON.stringify(calls)).not.toContain('geheim')
    expect(read.end(exit)).toEqual({ kind: 'completed' })
  })

  it('nimmt mit Interaktionen auch eine leere Serverliste ohne MCP-Werkzeuge an', () => {
    const { write, initialized } = output(true)
    write(init)
    expect(initialized).toHaveBeenCalledOnce()
  })

  it.each([
    ['fremder Server', { mcp_servers: [{ name: 'fremd', status: 'connected' }] }],
    ['zweiter Server', { mcp_servers: [server, { name: 'fremd' }] }],
    ['Server ohne Namen', { mcp_servers: [{ status: 'connected' }] }],
    ['fremdes Werkzeug des Servers', { tools: [...withServer.tools, 'mcp__minimap-interactions__delete'] }],
    ['Werkzeug eines fremden Servers', { tools: [...withServer.tools, 'mcp__fremd__lesen'] }],
    ['Werkzeuge ohne Server', { mcp_servers: [] }],
    ['schreibendes Werkzeug', { tools: [...withServer.tools, 'Bash'] }]
  ])('verweigert mit Interaktionen: %s', (_name, patch) => {
    const { write, read, initialized, stop } = output(true)
    write({ ...withServer, ...patch }, result)
    expect(initialized).not.toHaveBeenCalled()
    expect(stop).toHaveBeenCalled()
    expect(read.end(exit)).toEqual({ kind: 'connection-lost' })
  })

  it.each([undefined, false])('verweigert ohne Interaktionen (%s) den Server und seine Werkzeuge', (interactions) => {
    for (const data of [withServer, { ...init, mcp_servers: [server] }, { ...withServer, mcp_servers: [] }]) {
      const { write, initialized, stop } = output(interactions)
      write(data)
      expect(initialized).not.toHaveBeenCalled()
      expect(stop).toHaveBeenCalled()
    }
  })
})

describe('Laufzeit und Start', () => {
  const signal = new AbortController().signal
  const cli =
    (text: string): Print =>
    async (args, _options, stdout) =>
      probe(args, stdout, '2.1.346', text) ? exit : { exitCode: 1, stderr: '' }

  it('meldet die Fähigkeit nur, wenn die CLI --allowedTools nennt; sonst bleibt das Profil gleich', async () => {
    const without = await probeClaude(cli(help), async () => true, signal)
    const withFlag = await probeClaude(cli(helpWithAllowed), async () => true, signal)
    expect(without).toMatchObject({ protocol: 'approval', interactions: false })
    expect(withFlag).toMatchObject({ protocol: 'approval', interactions: true })
    expect(withFlag.modes).toEqual(without.modes)
    expect(await probeClaude(undefined, async () => true, signal)).toMatchObject({ interactions: false })
  })

  function provider(text: string, launch: InteractionLaunch | undefined, initMessage: object, hang = false) {
    const turns: string[][] = []
    const events: string[] = []
    const print = vi.fn<Print>(async (args, { signal }, stdout) => {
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
      turns.push([...args])
      if (!hang) {
        stdout(line(initMessage) + line(result))
        return exit
      }
      stdout(line(initMessage))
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
      launch
    )
    async function run() {
      const connected = await native.connection()
      if (connected.state !== 'ready') throw new Error('nicht bereit')
      const open = v.parse(nativeOpen, { sessionId, accountId: connected.accountId, cwd })
      await native.open(open, (event) => events.push(event.kind))
      return native.start(request)
    }
    return { run, turns, native, events }
  }

  it('eine aktivierte Umgebung bekommt je Lauf eine Datei, die nach dem Lauf entzogen wird', async () => {
    const release = vi.fn(async () => {})
    const prepare = vi.fn<InteractionLaunch['prepare']>(async () => ({
      configPath: absolutePath('/daten/run.json'),
      release
    }))
    const { run, turns, native } = provider(helpWithAllowed, { prepare }, withServer)
    expect(await run()).toEqual({ value: true })
    await vi.waitFor(() => expect(release).toHaveBeenCalledOnce())
    expect(prepare).toHaveBeenCalledExactlyOnceWith({ cwd, sessionId, runId: 'lauf-1' })
    expect(turns).toHaveLength(1)
    expect(turns[0]).toEqual(printArgs(request, false, false, { configPath: absolutePath('/daten/run.json') }))
    native.dispose()
  })

  it.each([
    ['nicht aktiviert', helpWithAllowed, true],
    ['CLI ohne --allowedTools', help, false]
  ])('%s: kein Server, Start wie bisher', async (_name, text, asked) => {
    const prepare = vi.fn<InteractionLaunch['prepare']>(async () => undefined)
    const { run, turns, native } = provider(text, { prepare }, init)
    expect(await run()).toEqual({ value: true })
    expect(prepare).toHaveBeenCalledTimes(asked ? 1 : 0)
    expect(turns).toEqual([printArgs(request, false)])
    native.dispose()
  })

  it('ein fremder Server im init beendet auch einen aktivierten Lauf, ohne zweiten Start', async () => {
    const release = vi.fn(async () => {})
    const prepare = vi.fn<InteractionLaunch['prepare']>(async () => ({
      configPath: absolutePath('/daten/run.json'),
      release
    }))
    const foreign = { ...withServer, mcp_servers: [{ name: 'fremd', status: 'connected' }] }
    const { run, turns, native } = provider(helpWithAllowed, { prepare }, foreign)
    expect(await run()).toEqual({ reason: 'unclear' })
    await vi.waitFor(() => expect(release).toHaveBeenCalledOnce())
    expect(turns).toHaveLength(1)
    native.dispose()
  })

  it('ein Abbruch des Laufs entzieht das Token einmal und startet keine zweite Instanz', async () => {
    const release = vi.fn(async () => {})
    const prepare = vi.fn<InteractionLaunch['prepare']>(async () => ({
      configPath: absolutePath('/daten/run.json'),
      release
    }))
    const { run, turns, native, events } = provider(helpWithAllowed, { prepare }, withServer, true)
    expect(await run()).toEqual({ value: true })
    expect(release).not.toHaveBeenCalled()
    expect(await native.interrupt(request)).toEqual({ value: true })
    await vi.waitFor(() => expect(release).toHaveBeenCalledOnce())
    expect(events).toEqual(['started', 'interrupted'])
    expect(turns).toHaveLength(1)
    native.dispose()
  })
})
