import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { nativeSessionId } from '@src/shared/sessions/native-values'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { nativeEvent, type NativeEvent } from '@src/shared/sessions/native-session'
import { help, probe } from './test-protocol'

// Überlegung aus der Claude-CLI (native-agent-sessions/56). Der vollständige Block `thinking` mit
// `signature` ist in fixtures/claude-data/lines.json belegt; `thinking_delta` folgt dem Streamingformat
// der Messages-API, das die CLI mit `--include-partial-messages` durchreicht.
const session_id = v.parse(nativeSessionId, '88f7d8ac-a8ab-4455-a44c-e763aa8213e5')
const init = { type: 'system', subtype: 'init', session_id, tools: ['Read'], apiKeySource: 'none', mcp_servers: [] }
const terminal = { type: 'result', session_id, subtype: 'success', is_error: false, result: 'Fertig' }
const exit = { exitCode: 0, stderr: '' }
const line = (data: unknown) => JSON.stringify(data) + '\n'
const stream = (event: object) => ({ session_id, type: 'stream_event', event })
const assistant = (...content: object[]) => ({ session_id, type: 'assistant', message: { content } })
const thinkingStart = stream({
  type: 'content_block_start',
  index: 0,
  content_block: { type: 'thinking', thinking: '' }
})
const thinkingDelta = (thinking: string) =>
  stream({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking } })
const signature = stream({ type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 's' } })
const stop = stream({ type: 'content_block_stop', index: 0 })
const textDelta = (text: string) =>
  stream({ type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text } })

function setup() {
  const send = vi.fn()
  const reasoning = vi.fn()
  const halt = vi.fn()
  const output = readOutput(session_id, send, halt, {
    profile: 'read-only',
    initialized: () => undefined,
    control: () => undefined,
    activity: () => undefined,
    reasoning
  })
  const write = (...items: unknown[]) => {
    for (const item of items) output.read(line(item))
  }
  return { output, write, send, reasoning, halt }
}

describe('Überlegung der Claude-CLI', () => {
  it('meldet Beginn, Deltas und Ende vor dem Text und verdoppelt den vollständigen Block nicht', () => {
    const { write, output, send, reasoning } = setup()
    write(init, thinkingStart, thinkingDelta('Erst '), thinkingDelta('lesen.'), signature, stop)
    write(assistant({ type: 'thinking', thinking: 'Erst lesen.', signature: 'geheim' }))
    write(stream({ type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } }))
    write(textDelta('Antwort'), stream({ type: 'content_block_stop', index: 1 }))
    write(assistant({ type: 'text', text: 'Antwort' }), terminal)
    expect(output.end(exit)).toEqual({ kind: 'completed' })
    expect(reasoning.mock.calls).toEqual([[''], ['Erst '], ['lesen.'], ['']])
    expect(send.mock.calls).toEqual([['Antwort']])
    expect(JSON.stringify(reasoning.mock.calls)).not.toContain('geheim')
  })
  it('übernimmt einen ungestreamten Block und zeigt eine verschlüsselte Überlegung nur als Wort', () => {
    const { write, output, reasoning } = setup()
    write(init, assistant({ type: 'thinking', thinking: 'Plan', signature: 's' }))
    write(assistant({ type: 'redacted_thinking', data: 'verschlüsselt' }))
    write(stream({ type: 'content_block_start', index: 0, content_block: { type: 'redacted_thinking', data: 'x' } }))
    write(stop, assistant({ type: 'redacted_thinking', data: 'x' }), terminal)
    expect(output.end(exit)).toEqual({ kind: 'completed' })
    expect(reasoning.mock.calls).toEqual([['Plan'], ['', true], ['', true], ['', true]])
  })
  it('zählt die Überlegung nicht als Antwort: ohne Text bleibt nur die Endantwort', () => {
    const { write, output, send, reasoning } = setup()
    write(init, thinkingStart, thinkingDelta('Nur gedacht'), stop, terminal)
    expect(output.end(exit)).toEqual({ kind: 'completed' })
    expect(reasoning).toHaveBeenCalledWith('Nur gedacht')
    expect(send.mock.calls).toEqual([['Fertig']])
  })
  it('schneidet an der Grenze des Antworttexts ab, ohne den Lauf zu beenden', () => {
    const { write, output, reasoning, halt } = setup()
    write(init, thinkingStart, thinkingDelta('x'.repeat(150000)), thinkingDelta('y'.repeat(150000)), stop, terminal)
    expect(output.end(exit)).toEqual({ kind: 'completed' })
    expect(halt).not.toHaveBeenCalled()
    const texts = reasoning.mock.calls.map(([text]) => text as string)
    expect(texts.every((text) => text.length <= 100000)).toBe(true)
    expect(texts.join('').length).toBe(256 * 1024)
    expect(texts.at(-1)).toBe('')
  })
  it('beendet den Lauf nicht an einem Delta fremder Form', () => {
    const { write, output, reasoning, halt } = setup()
    const odd = stream({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', text: 'anders' } })
    write(init, thinkingStart, odd, thinkingDelta(''), stop, terminal)
    expect(output.end(exit)).toEqual({ kind: 'completed' })
    expect(halt).not.toHaveBeenCalled()
    expect(reasoning.mock.calls).toEqual([[''], ['']])
  })
  it('lässt ohne Empfänger alles wie bisher', () => {
    const send = vi.fn()
    const output = readOutput(session_id, send, vi.fn(), {
      profile: 'read-only',
      initialized: () => undefined,
      control: () => undefined,
      activity: () => undefined
    })
    for (const item of [init, thinkingStart, thinkingDelta('a'), stop, terminal]) output.read(line(item))
    expect(output.end(exit)).toEqual({ kind: 'completed' })
  })
})

it('meldet die Überlegung über den Anbieter als eigene Ereignisse mit Zeitpunkt vor dem Text', async () => {
  const sessionId = session_id
  const cli = { version: '2.1.346', help }
  const auth = {
    loggedIn: true,
    email: 'user@example.org',
    orgId: 'org',
    authMethod: 'claude.ai',
    apiProvider: 'firstParty',
    subscriptionType: 'pro'
  }
  const turn = [
    init,
    thinkingStart,
    thinkingDelta('Plan'),
    stop,
    textDelta('Antwort'),
    { ...terminal, result: 'Antwort' }
  ]
  const print = vi.fn<Print>(async (args, _options, stdout) => {
    if (probe(args, stdout, cli.version, cli.help)) return exit
    stdout(args.includes('auth') ? JSON.stringify(auth) : turn.map(line).join(''))
    return exit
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
    // Der Startdienst über demselben Ersatz (cli-aufrufe/02): ohne ihn keine Turns.
    cliCallsOver(print)
  )
  const events: NativeEvent[] = []
  const connected = await provider.connection()
  if (connected.state !== 'ready') throw new Error(connected.state)
  await provider.open(v.parse(nativeOpen, { sessionId, accountId: connected.accountId, cwd: '/repo' }), (event) =>
    events.push(v.parse(nativeEvent, event))
  )
  const config = { cwd: '/repo', model: 'sonnet', effort: null, profile: 'read-only' }
  await provider.start(v.parse(nativeStart, { sessionId, runId: 'one', config, prompt: 'Text', references: [] }))
  await vi.waitFor(() => expect(events.at(-1)?.kind).toBe('completed'))
  expect(events.map((e) => (e.kind === 'reasoning' ? 'reasoning:' + e.text : e.kind))).toEqual([
    'started',
    'reasoning:',
    'reasoning:Plan',
    'reasoning:',
    'text-delta',
    'completed'
  ])
  expect(events[1]).toMatchObject({ observedAt: expect.any(Number), runId: 'one' })
  provider.dispose()
})
