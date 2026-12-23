import { help, probe } from './test-protocol'
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import { readOutput } from '@src/main/adapters/claude-native/output'
import type { Print } from '@src/main/adapters/claude-native/access'
import type { CheckoutOwners } from '@src/main/ports/checkout-owners'
import { nativeOpen, nativeResume, nativeStart } from '@src/shared/sessions/native-provider'
import { nativeEvent, type NativeEvent } from '@src/shared/sessions/native-session'
import { cliCallsOver } from '@tests/fakes/cli-calls'

const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
const other = '09087ae4-2ea6-4102-a43f-235d0bbf9c23'
const auth = {
  loggedIn: true,
  email: 'user@example.org',
  orgId: 'org',
  authMethod: 'claude.ai',
  apiProvider: 'firstParty',
  subscriptionType: 'pro'
}
const init = { type: 'system', subtype: 'init', session_id: sessionId, tools: [], mcp_servers: [] }
const delta = {
  type: 'stream_event',
  session_id: sessionId,
  event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Antwort' } }
}
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Antwort' }
const exit = { exitCode: 0, stderr: '' }
const cwd = '/repo'
const config = { cwd, model: 'sonnet', effort: null, profile: 'read-only' }
const line = (data: unknown) => JSON.stringify(data) + '\n'
const request = v.parse(nativeStart, { sessionId, runId: 'one', config, prompt: 'Text\n--model other', references: [] })

function setup(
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
    undefined,
    undefined,
    cliCallsOver(print)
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
function reviewSetup(turn: Print) {
  const { provider, cli } = setup(turn)
  const signal = new AbortController().signal
  const allowed = vi.fn(() => true)
  cli.sealed = true
  const run = () =>
    provider.review!({ sessionId: request.sessionId, model: 'sonnet', prompt: 'Prüfen', allowed, signal })
  return { run, allowed, cli }
}
it('schließt beim Prüfstart Werkzeuge, Hooks, Wiederaufnahme und das Projektverzeichnis aus', async () => {
  const { run } = reviewSetup(async (args, options, stdout) => {
    expect(options.cwd).toContain('minimap-review-')
    expect(args[args.indexOf('--tools') + 1]).toBe('')
    expect(args).toContain('--no-session-persistence')
    expect(args).not.toContain('--resume')
    expect(args[args.indexOf('--mcp-config') + 1]).toBe('{"mcpServers":{}}')
    expect(args[args.indexOf('--settings') + 1]).toContain('"disableAllHooks":true')
    expect(await options.beforeInput?.(1, Promise.resolve())).toBe(true)
    stdout(line(init) + line(result))
    return exit
  })
  expect(await run()).toEqual({ value: 'Antwort' })
})
it.each(['Read', 'Write', 'Edit', 'Bash', 'Agent', 'mcp__test'])(
  'verwirft unerwartete tatsächliche Rechte für %s',
  async (name) => {
    const { run } = reviewSetup(async (_args, options, stdout) => {
      await options.beforeInput?.(1, Promise.resolve())
      stdout(line({ ...init, tools: [name] }) + line(result))
      expect(options.signal.aborted).toBe(true)
      return exit
    })
    expect(await run()).toEqual({ reason: 'invalid-result' })
  }
)
it('verweigert die Review ohne nachgewiesene Abschaltung der Speicherung oder ohne Werkzeugoption', async () => {
  const turn = vi.fn<Print>()
  const { run, cli } = reviewSetup(turn)
  cli.sealed = false
  expect(await run()).toEqual({ reason: 'incompatible' })
  cli.sealed = true
  cli.help = help.replace('--tools ', '')
  expect(await run()).toEqual({ reason: 'incompatible' })
  cli.version = '2.0.999'
  cli.help = help
  expect(await run()).toEqual({ reason: 'incompatible' })
  expect(turn).not.toHaveBeenCalled()
})
it.each(['2.1.346', '2.1.400', '2.2.0'])(
  'erlaubt die Review mit Version %s und passenden Optionen',
  async (version) => {
    const { run, cli } = reviewSetup(async (_args, options, stdout) => {
      await options.beforeInput?.(1, Promise.resolve())
      stdout(line(init) + line(result))
      return exit
    })
    cli.version = version
    expect(await run()).toEqual({ value: 'Antwort' })
  }
)
it('verweigert die Eingabe, wenn die Freigabe nach dem Prozessstart erlischt', async () => {
  const { run, allowed } = reviewSetup(async (_args, options) => {
    allowed.mockReturnValue(false)
    expect(await options.beforeInput?.(1, Promise.resolve())).toBe(false)
    return exit
  })
  expect(await run()).toEqual({ reason: 'permission-required' })
})
it('verwirft nachträgliche Werkzeugfreigaben auch nach leerer Werkzeugliste', async () => {
  const { run } = reviewSetup(async (_args, options, stdout) => {
    await options.beforeInput?.(1, Promise.resolve())
    stdout(line(init) + line({ type: 'control_request', request: { tool_name: 'Write' } }) + line(result))
    return exit
  })
  expect(await run()).toEqual({ reason: 'invalid-result' })
})
it.each(['approval', 'read-only'] as const)(
  'bindet nur einen schreibenden Prozess an die Arbeitskopie (%s)',
  async (profile) => {
    const mark = vi.fn<CheckoutOwners['mark']>().mockResolvedValue({ dispose: vi.fn() })
    const exited = Promise.resolve()
    const { provider, connect } = setup(
      async (_args, options, stdout) => {
        if (options.beforeInput) await options.beforeInput(42, exited)
        stdout(line(init) + line(result))
        return exit
      },
      { mark, occupied: async () => false }
    )
    const { accountId } = await connect()
    expect(await provider.start({ ...request, config: { ...request.config, profile } })).toEqual({ value: true })
    if (profile === 'approval')
      expect(mark).toHaveBeenCalledExactlyOnceWith(cwd, 'claude', accountId, sessionId, 42, exited)
    else expect(mark).not.toHaveBeenCalled()
    provider.dispose()
  }
)

it('meldet eine fehlende Schreibbelegung als belegt und hält die Session für eine neue Anfrage offen', async () => {
  const mark = vi.fn<CheckoutOwners['mark']>().mockResolvedValueOnce(undefined).mockResolvedValue({ dispose: vi.fn() })
  const { provider, connect, events } = setup(
    async (_args, options, stdout) => {
      if (!(await options.beforeInput?.(42, Promise.resolve()))) return { reason: 'canceled' }
      stdout(line(init) + line(result))
      return exit
    },
    { mark, occupied: async () => false }
  )
  await connect()
  const start = (runId: string) =>
    provider.start(v.parse(nativeStart, { ...request, runId, config: { ...config, profile: 'approval' } }))
  expect(await start('eins')).toEqual({ reason: 'busy' })
  expect(events).toHaveLength(0)
  expect(await start('zwei')).toEqual({ value: true })
  provider.dispose()
})

it('prüft vor jedem Auftrag erneut und behält Freigaben bei neueren 2.x-Versionen mit denselben Optionen', async () => {
  const { provider, cli, connect, print } = setup()
  expect(await provider.inspectRuntime?.()).toEqual({ protocol: 'approval', version: '2.1.346', reason: null })
  await connect()
  cli.version = '2.1.347'
  expect(await provider.capabilities()).toMatchObject({
    value: { version: cli.version, profiles: ['read-only', 'approval'] }
  })
  cli.version = '2.1.345'
  expect(await provider.start(request)).toEqual({ reason: 'incompatible' })
  cli.version = '3.0.0'
  expect(await provider.start(request)).toEqual({ reason: 'incompatible' })
  expect(print.mock.calls.some(([args]) => args.includes('-p'))).toBe(false)
})
it('bietet Arbeitsordner und Ohne Rückfragen nur bei erkannten Modi an und startet sie sonst nicht', async () => {
  const { provider, cli, connect, print } = setup()
  await connect()
  expect(await provider.capabilities()).toMatchObject({ value: { profiles: ['read-only', 'approval'] } })
  for (const profile of ['workspace', 'full'] as const)
    expect(await provider.start({ ...request, config: { ...request.config, profile } })).toEqual({
      reason: 'unsupported'
    })
  expect(print.mock.calls.some(([args]) => args.includes('-p'))).toBe(false)
  cli.help = `${help} --allow-dangerously-skip-permissions --permission-mode (choices: "acceptEdits", "bypassPermissions")`
  expect(await provider.capabilities()).toMatchObject({
    value: { profiles: ['read-only', 'approval', 'workspace', 'full'], features: { bypass: 'confirmed' } }
  })
  provider.dispose()
})
it('misst nur die letzte Hauptantwort mit dem passenden Modellfenster einschließlich Cache und Zeitpunkt', async () => {
  const usage = { input_tokens: 12, output_tokens: 8, cache_read_input_tokens: 100, cache_creation_input_tokens: 7 }
  const content = [{ type: 'text', text: 'Antwort' }]
  const assistant = {
    type: 'assistant',
    session_id: sessionId,
    parent_tool_use_id: null,
    message: { content, model: 'exact', usage, stop_reason: 'end_turn' }
  }
  const earlier = { ...assistant, message: { ...assistant.message, usage: { ...usage, input_tokens: 999 } } }
  const modelUsage = {
    other: { contextWindow: 32000 },
    exact: { contextWindow: 2048, inputTokens: 1100, outputTokens: 20 }
  }
  const { provider, events, connect } = setup(async (_args, _options, stdout) => {
    stdout(
      [
        init,
        earlier,
        assistant,
        { ...earlier, parent_tool_use_id: 'subagent' },
        { ...result, modelUsage, usage: { ...usage, input_tokens: 2000 } }
      ]
        .map(line)
        .join('')
    )
    return exit
  })
  await connect()
  await provider.start(request)
  await vi.waitFor(() => expect(events.at(-1)?.kind).toBe('completed'))
  expect(events.filter((item) => item.kind === 'context-usage')).toEqual([
    {
      kind: 'context-usage',
      usage: { used: 127, limit: 2048, origin: 'estimated', measuredAt: expect.any(Number) },
      sessionId,
      runId: request.runId,
      sequence: 5
    }
  ])
  provider.dispose()
})
it('verwendet nur die bestehende Abo-Anmeldung ohne An- oder Abmeldung', async () => {
  const { provider, print, account, policy } = setup()
  for (const method of [provider.signIn, provider.cancelSignIn, provider.signOut]) {
    const info = await method()
    expect(info).toMatchObject({ state: 'ready', subscription: true })
    expect(JSON.stringify(info)).not.toContain(auth.email)
  }
  expect(print.mock.calls.every(([args]) => args.join(' ') === '--setting-sources  auth status --json')).toBe(true)
  for (const denied of [
    { authMethod: 'api_key' },
    { apiProvider: 'thirdParty' },
    { subscriptionType: null },
    { orgId: '' }
  ]) {
    account({ ...auth, ...denied })
    expect(await provider.connection()).toMatchObject({ reason: 'not-entitled' })
  }
  account({ loggedIn: false })
  expect(await provider.connection()).toMatchObject({ state: 'sign-in-required' })
  account({})
  expect(await provider.connection()).toMatchObject({ reason: 'invalid-result' })
  policy.available.mockResolvedValue(false)
  expect(await provider.connection()).toMatchObject({ reason: 'permission-required' })
})
it('bindet denselben Thread über zwei Aufträge und einen Neustart, übergibt den Auftrag nur an stdin', async () => {
  const { provider, connect, events, print, emit } = setup()
  const input = await connect()
  expect(await provider.open(input, emit)).toEqual({ reason: 'busy' })
  expect(await provider.capabilities()).toMatchObject({ value: { profiles: ['read-only', 'approval'] } })
  await provider.start(request)
  await vi.waitFor(() => expect(events.map((e) => e.kind)).toEqual(['started', 'text-delta', 'completed']))
  expect(events[1]).toMatchObject({ text: 'Antwort' })
  expect(await provider.start(request)).toEqual({ reason: 'wrong-run' })
  await provider.start(
    v.parse(nativeStart, {
      ...request,
      runId: 'two',
      references: [{ kind: 'file', entry: 'README.md' }],
      contents: [{ index: 0, text: 'Inhalt' }]
    })
  )
  await vi.waitFor(() => expect(events).toHaveLength(6))
  await provider.close(request.sessionId)
  const resume = v.parse(nativeResume, {
    ...input,
    threadId: sessionId,
    sequence: 6,
    lastRun: { config, runId: 'two', result: { kind: 'completed' } }
  })
  expect(await provider.resume(resume, emit)).toMatchObject({ value: { sequence: 6 } })
  await provider.start(v.parse(nativeStart, { ...request, runId: 'three' }))
  await vi.waitFor(() => expect(events).toHaveLength(9))
  expect(events.map((e) => e.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  const turns = print.mock.calls.filter(([args]) => args.includes('-p'))
  expect(turns.map(([args]) => args.slice(-2))).toEqual([
    ['--session-id', sessionId],
    ['--resume', sessionId],
    ['--resume', sessionId]
  ])
  for (const [args] of turns) {
    expect(args).toContain('--strict-mcp-config')
    expect(args).toContain('--disable-slash-commands')
    expect(args[args.indexOf('--tools') + 1]).toBe('Read,Glob,Grep,AskUserQuestion')
    expect(args[args.indexOf('--input-format') + 1]).toBe('stream-json')
    expect(args).not.toContain(request.prompt)
    expect(args).not.toContain('--fallback-model')
  }
  expect(JSON.parse(turns[0]![1].stdin)).toMatchObject({
    type: 'user',
    session_id: sessionId,
    message: { content: [{ type: 'text', text: request.prompt }] }
  })
  expect(turns[1]?.[1].stdin).toContain('Inhalt')
  provider.dispose()
})
it('lehnt ein fremdes Konto, geänderten Ordner und nicht unterstützte Eingaben vor dem Start ab', async () => {
  const { provider, connect, events, account, emit, print } = setup()
  const input = await connect()
  for (const patch of [
    { config: { ...config, profile: 'workspace' } },
    { config: { ...config, model: 'other' } },
    { references: [{ kind: 'skill', id: 'review' }] },
    { references: [{ kind: 'file', entry: 'index.ts' }] },
    { references: [{ kind: 'attachment', name: 'bild.png' }] }
  ])
    expect(await provider.start(v.parse(nativeStart, { ...request, ...patch }))).toEqual({ reason: 'unsupported' })
  expect(await provider.start(v.parse(nativeStart, { ...request, config: { ...config, cwd: '/other' } }))).toEqual({
    reason: 'missing-folder'
  })
  account({ ...auth, orgId: 'other' })
  expect(await provider.start(request)).toEqual({ reason: 'wrong-account' })
  await provider.close(request.sessionId)
  const resume = { ...input, threadId: sessionId, sequence: 1, lastRun: null }
  expect(await provider.resume(v.parse(nativeResume, { ...resume, threadId: other }), emit)).toEqual({
    reason: 'wrong-session'
  })
  expect(
    await provider.resume(
      v.parse(nativeResume, { ...resume, lastRun: { config, runId: 'x', result: { kind: 'unknown' } } }),
      emit
    )
  ).toEqual({ reason: 'unclear' })
  expect(events).toHaveLength(0)
  expect(print.mock.calls.some(([args]) => args.includes('-p'))).toBe(false)
})
it('bestätigt die Zustellung erst nach der Initialisierung der richtigen CLI-Session', async () => {
  const { provider, connect, events } = setup(async (_args, _options, stdout) => {
    stdout(line({ ...init, session_id: other }))
    return exit
  })
  await connect()
  expect(await provider.start(request)).toEqual({ reason: 'unclear' })
  expect(events).toHaveLength(0)
  expect(await provider.start(request)).toEqual({ reason: 'wrong-session' })
  provider.dispose()
})
it('reserviert den Start schon während der Kontoprüfung und wartet beim Abbruch auf das Prozessende', async () => {
  const { provider, connect, events } = setup((_args, { signal }, stdout) => {
    stdout(line(init))
    return new Promise((resolve) => signal.addEventListener('abort', () => resolve({ reason: 'canceled' })))
  })
  await connect()
  const first = provider.start(request)
  expect(await provider.start(request)).toEqual({ reason: 'busy' })
  await first
  expect(await provider.start(request)).toEqual({ reason: 'busy' })
  expect(await provider.interrupt(request)).toEqual({ value: true })
  expect(events.map((e) => e.kind)).toEqual(['started', 'interrupted'])
  expect(await provider.interrupt(request)).toEqual({ reason: 'wrong-run' })
  provider.dispose()
})
it('beendet den Lauf nach fremden, abgeschnittenen oder unerwarteten Daten ohne Erfolgsbestätigung', () => {
  for (const data of [
    line({ ...init, session_id: other }),
    line({ ...init, tools: ['Read'] }),
    line(delta),
    line(init) + line({ ...delta, session_id: other }),
    line(init) + line({ ...result, session_id: other }),
    line(init) + line(result) + line(result),
    line(init) + line({ ...delta, event: { type: 'content_block_start', content_block: { type: 'tool_use' } } }),
    line(init) + line({ ...delta, event: { type: 'content_block_delta', delta: { type: 'text_delta' } } }),
    line(init) + line({ type: 'result' }),
    '{}\n',
    '{',
    'a'.repeat(530000),
    line(init) + line({ ...result, result: 'x'.repeat(270000) })
  ]) {
    const emit = vi.fn()
    const output = readOutput(request.sessionId, emit, vi.fn())
    output.read(data)
    expect(output.end(exit)).toEqual({ kind: 'connection-lost' })
    expect(emit).not.toHaveBeenCalled()
  }
})
it('nutzt die Endantwort ohne Teiltexte und unterscheidet Fehler von ungewissem Ausgang', () => {
  const emit = vi.fn()
  function finish(patch: object) {
    const output = readOutput(request.sessionId, emit, vi.fn())
    output.read(line(init) + line({ ...result, ...patch }))
    return output.end(exit)
  }
  expect(finish({})).toEqual({ kind: 'completed' })
  expect(emit).toHaveBeenCalledExactlyOnceWith('Antwort')
  expect(finish({ is_error: true })).toMatchObject({ kind: 'failed', reusable: true })
  expect(finish({ permission_denials: [{}] })).toMatchObject({ kind: 'failed', reusable: false })
  expect(finish({ subtype: 'unexpected' })).toEqual({ kind: 'connection-lost' })
})

it('liefert bei abgebrochener CLI einen geschlossenen Fehlergrund', async () => {
  const { run } = reviewSetup(async () => {
    throw new Error('IO')
  })
  await expect(run()).resolves.toEqual({ reason: 'unavailable' })
})
