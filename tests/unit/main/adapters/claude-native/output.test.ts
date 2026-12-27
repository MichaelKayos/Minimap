import * as v from 'valibot'
import { expect, it, vi } from 'vitest'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { nativeSessionId, tool } from '@src/shared/sessions/native-values'

const session_id = v.parse(nativeSessionId, '88f7d8ac-a8ab-4455-a44c-e763aa8213e5')
const init = {
  type: 'system',
  subtype: 'init',
  session_id,
  tools: ['Read', 'Grep', 'Glob', 'AskUserQuestion'],
  apiKeySource: 'none',
  mcp_servers: []
}
const editInit = { ...init, tools: [...init.tools, 'Edit', 'Write'] }
const terminal = { type: 'result', session_id, subtype: 'success', is_error: false, result: 'Fertig' }
const assistant = (...content: object[]) => ({ session_id, type: 'assistant', message: { content } })
const toolUse = (id: string, name: string, input: object) => ({ type: 'tool_use', id, name, input })
const toolResult = (tool_use_id: string, is_error = false) => ({
  session_id,
  type: 'user',
  message: { content: [{ type: 'tool_result', tool_use_id, is_error, content: 'privat' }] }
})
const partial = (content_block: object) => ({
  session_id,
  type: 'stream_event',
  event: { type: 'content_block_start', content_block }
})
const exit = { exitCode: 0, stderr: '' }
const edit = toolUse('e', 'Edit', { file_path: '/repo/main.ts', old_string: 'privat', new_string: 'neu' })
const read = toolUse('r', 'Read', { file_path: '/repo/a.txt' })
const denial = { tool_name: 'Edit', tool_use_id: 'e', tool_input: edit.input }
const line = (data: unknown) => JSON.stringify(data) + '\n'

function setup(profile: 'read-only' | 'approval' = 'read-only', shell = false, agentApi = false) {
  const trace: string[] = []
  const calls: v.InferOutput<typeof tool>[] = []
  const initialized = vi.fn(() => trace.push('init'))
  const control = vi.fn((_data: unknown) => trace.push('control'))
  const result = vi.fn(() => trace.push('result'))
  const denied = vi.fn((_id: string) => false)
  const serverMissing = vi.fn()
  const send = vi.fn()
  const stop = vi.fn()
  const consumption = vi.fn()
  const output = readOutput(session_id, send, stop, {
    consumption,
    profile,
    shell,
    agentApi,
    serverMissing,
    initialized,
    control,
    result,
    denied,
    activity: (item) => {
      calls.push(v.parse(tool, item))
      trace.push(item.status)
    },
    settled: (id) => trace.push(id)
  })
  function write(...items: unknown[]) {
    for (const item of items) output.read(line(item))
  }
  return { output, write, send, stop, initialized, control, result, calls, trace, denied, serverMissing, consumption }
}
it('übernimmt nur Kosten und Tokenzahlen des bestätigten Ergebnisses', () => {
  const { write, output, consumption } = setup()
  write(init, {
    ...terminal,
    usage: { input_tokens: 30, output_tokens: 15 },
    total_cost_usd: 0.012,
    modelUsage: { demo: { costUSD: 0.012 } }
  })
  expect(consumption).not.toHaveBeenCalled()
  expect(output.end(exit)).toEqual({ kind: 'completed' })
  expect(consumption).toHaveBeenCalledWith(30, 15, 0.012, { calls: [], models: [{ model: 'demo', costUSD: 0.012 }] })
})
const bashInit = { ...editInit, tools: [...editInit.tools, 'Bash'] }
it('misst nur abgeschlossene Modellaufrufe und verwirft Unteragenten und fremde Preise', () => {
  const { write, output, consumption } = setup()
  const stream = (type: string, model: string, parent_tool_use_id: string | null = null) => ({
    type: 'stream_event',
    session_id,
    parent_tool_use_id,
    event: { type, message: { model } }
  })
  write(
    init,
    stream('message_start', 'demo'),
    stream('message_start', 'child', 'sub'),
    stream('message_stop', 'child', 'sub'),
    stream('message_stop', 'demo'),
    stream('message_start', 'open'),
    { ...terminal, usage: { input_tokens: 30, output_tokens: 15 }, modelUsage: { demo: { costUSD: -1 }, bad: 'bad' } }
  )
  expect(output.end(exit)).toEqual({ kind: 'completed' })
  expect(consumption).toHaveBeenCalledWith(30, 15, undefined, {
    calls: [{ model: 'demo', at: expect.any(Number), duration: expect.any(Number) }],
    models: []
  })
})
it('erkennt die abgelaufene Anmeldung nur bei einem bestätigten CLI-Fehler', () => {
  const result = 'Failed to authenticate: OAuth session expired and could not be refreshed'
  const failed = setup()
  failed.write(init, { ...terminal, is_error: true, result })
  expect(failed.output.end({ exitCode: 1, stderr: '' })).toEqual({ kind: 'failed', reason: 'expired', reusable: true })
  const quoted = setup()
  quoted.write(init, { ...terminal, result })
  expect(quoted.output.end(exit)).toEqual({ kind: 'completed' })
})

it.each([
  ['rate_limit', 'rate-limited'],
  ['authentication_failed', 'signed-out'],
  ['unknown', 'failed']
])('ordnet den bestätigten Fehler %s zu', (error, reason) => {
  const failed = setup()
  failed.write(init, { ...terminal, is_error: true, error })
  expect(failed.output.end({ exitCode: 1, stderr: '' })).toEqual({ kind: 'failed', reason, reusable: true })
})
const command = '  node --version\n'
const bash = toolUse('b', 'Bash', { command })
function commandResult(content: unknown, tool_use_result: unknown, is_error = false) {
  return {
    type: 'user',
    session_id,
    tool_use_result,
    message: { content: [{ type: 'tool_result', tool_use_id: 'b', content, is_error }] }
  }
}

it('erlaubt Bash nur bei aktivierter Shell im Freigabeprofil und nach Ankündigung', () => {
  for (const session of [setup(), setup('read-only', true), setup('approval')]) {
    session.write({ ...init, tools: ['Bash'] }, assistant(bash))
    expect(session.stop).toHaveBeenCalledOnce()
    expect(session.initialized).not.toHaveBeenCalled()
    expect(session.calls).toEqual([])
  }
  const { write, stop } = setup('approval', true)
  write(editInit, partial(bash))
  expect(stop).toHaveBeenCalledOnce()
})

it('lässt einen nach Rechtewechsel gesperrten Aufruf erst nach bestätigtem Prozessabbruch fortsetzen', () => {
  const session = setup()
  session.write(init, partial(bash))
  expect(session.stop).toHaveBeenCalledOnce()
  expect(session.output.end({ reason: 'canceled' })).toEqual({
    kind: 'failed',
    reason: 'permission-required',
    reusable: true
  })
  expect(session.output.end({ reason: 'unclear' })).toEqual({ kind: 'connection-lost' })
})
it('zeigt den genauen Befehl und die bestätigte Ausgabe ohne erfundenen Exit-Code', () => {
  const { write, output, calls, trace } = setup('approval', true)
  const response = commandResult('Modelltext', { stdout: 'v24.20.0', stderr: '', interrupted: false })
  write(bashInit, partial(bash), assistant(bash), response, response, terminal)
  expect(output.end(exit)).toEqual({ kind: 'completed' })
  expect(trace).toEqual(['init', 'running', 'b', 'completed', 'result'])
  expect(calls[0]).toMatchObject({ actionId: 'b', action: 'command', status: 'running', target: command })
  expect(calls[1]).toMatchObject({
    actionId: 'b',
    action: 'command',
    target: command,
    status: 'completed',
    output: { text: 'v24.20.0', truncated: false }
  })
  expect(calls[1]).not.toHaveProperty('exitCode')
})

it('liest keine Nummer aus der Fehlerausgabe und akzeptiert nur numerische Rückgabewerte', () => {
  for (const structured of [undefined, { exitCode: '7' }, { exitCode: 1.5 }]) {
    const { write, calls } = setup('approval', true)
    write(bashInit, assistant(bash), commandResult('Exit code 7\nFehler', structured, true))
    expect(calls[1]).toMatchObject({ status: 'failed', output: { text: 'Exit code 7\nFehler', truncated: false } })
    expect(calls[1]).not.toHaveProperty('exitCode')
  }
  const { write, calls } = setup('approval', true)
  write(
    bashInit,
    assistant(bash),
    commandResult('Exit code 99', { exitCode: 7, stdout: 'Anfang', stderr: 'Fehler' }, true)
  )
  expect(calls[1]).toMatchObject({ status: 'failed', exitCode: 7, output: { text: 'Anfang\nFehler' } })
})

it('begrenzt lange Befehlsausgabe und erkennt Abbruch und Ablehnung', () => {
  const interrupted = setup('approval', true)
  const text = 'a'.repeat(65536)
  interrupted.write(
    bashInit,
    assistant(bash),
    commandResult([{ type: 'text', text: text + 'x' }], { interrupted: true })
  )
  expect(interrupted.calls[1]).toMatchObject({ status: 'interrupted', output: { text, truncated: true } })
  const refused = setup('approval', true)
  refused.denied.mockReturnValue(true)
  refused.write(bashInit, assistant(bash), commandResult('privat', { exitCode: 0, stdout: 'privat' }, true))
  expect(refused.calls[1]?.status).toBe('declined')
  expect(refused.calls[1]).not.toHaveProperty('output')
  expect(refused.calls[1]).not.toHaveProperty('exitCode')
})

it('ordnet zusätzliche Ausgaben weder Dateiwerkzeugen noch mehreren Ergebnissen gleichzeitig zu', () => {
  const { write, calls } = setup('approval', true)
  write(bashInit, assistant(read), { ...toolResult('r'), tool_use_result: { stdout: 'privat', exitCode: 0 } })
  expect(calls[1]).not.toHaveProperty('output')
  expect(calls[1]).not.toHaveProperty('exitCode')
  const result = commandResult('richtig', { stdout: 'privat', exitCode: 0 })
  write(assistant(bash), {
    ...result,
    message: { content: [...result.message.content, { type: 'text', text: 'privat' }] }
  })
  expect(calls[3]?.output?.text).toBe('richtig')
  expect(calls[3]).not.toHaveProperty('exitCode')
})
it('leitet Steuerung und Rücknahme vor der Bindung weiter und meldet das Ergebnis bereits vor Prozessende', () => {
  const { write, output, control, trace, result } = setup()
  const request = { type: 'control_request', request_id: 'x', request: { subtype: 'can_use_tool' } }
  const cancel = { type: 'control_cancel_request', request_id: 'x' }
  write({ type: 'system', subtype: 'ui_invalidate' }, request, cancel, init, terminal)
  expect(control.mock.calls).toEqual([[request], [cancel]])
  expect(trace).toEqual(['control', 'control', 'init', 'result'])
  expect(output.end(exit)).toEqual({ kind: 'completed' })
  expect(result).toHaveBeenCalledOnce()
})
it('verweigert fremde Sessions, unerwartete Werkzeuge, API-Schlüssel und MCP vor der Freigabe', () => {
  for (const patch of [
    { session_id: 'other' },
    { tools: ['Bash'] },
    { tools: ['Edit'] },
    { tools: ['Write'] },
    { tools: ['mcp__test'] },
    { tools: 42 },
    { apiKeySource: 'ANTHROPIC_API_KEY' },
    { permissionMode: 'bypassPermissions' },
    { mcp_servers: [{ name: 'm' }] }
  ]) {
    const { write, initialized, stop, output, send } = setup()
    write({ ...init, ...patch }, terminal)
    expect(initialized).not.toHaveBeenCalled()
    expect(stop).toHaveBeenCalledOnce()
    expect(send).not.toHaveBeenCalled()
    expect(output.end(exit)).toEqual({ kind: 'connection-lost' })
  }
})
it('mit dem Server minimap: nur er und seine Werkzeuge beim init, ein Aufruf als Werkzeug (agenten-zugriff/11)', () => {
  const minimapInit = {
    ...init,
    tools: [...init.tools, 'mcp__minimap__view_show'],
    mcp_servers: [{ name: 'minimap', status: 'connected' }]
  }
  const { write, output, calls, initialized } = setup('read-only', false, true)
  const show = toolUse('v', 'mcp__minimap__view_show', {})
  write(minimapInit, assistant(show), toolResult('v'), terminal)
  expect(initialized).toHaveBeenCalledOnce()
  expect(output.end(exit)).toEqual({ kind: 'completed' })
  expect(calls.map(({ action, status, target }) => [action, status, target])).toEqual([
    ['other', 'running', 'mcp__minimap__view_show'],
    ['other', 'completed', 'mcp__minimap__view_show']
  ])
  for (const patch of [
    { mcp_servers: [{ name: 'fremd', status: 'connected' }] },
    { mcp_servers: [{ name: 'minimap' }, { name: 'minimap' }] },
    { tools: [...init.tools, 'mcp__fremd__x'] }
  ]) {
    const refused = setup('read-only', false, true)
    refused.write({ ...minimapInit, ...patch }, terminal)
    expect(refused.initialized).not.toHaveBeenCalled()
  }
  const without = setup()
  without.write(minimapInit, terminal)
  expect(without.initialized).not.toHaveBeenCalled()
})
it('fehlt minimap im init (etwa unter --safe-mode), läuft der Turn und meldet das Fehlen (agenten-zugriff/11)', () => {
  const missing = setup('read-only', false, true)
  missing.write(init, terminal)
  expect(missing.initialized).toHaveBeenCalledOnce()
  expect(missing.serverMissing).toHaveBeenCalledOnce()
  const present = setup('read-only', false, true)
  present.write({ ...init, mcp_servers: [{ name: 'minimap', status: 'connected' }] }, terminal)
  expect(present.serverMissing).not.toHaveBeenCalled()
  const without = setup()
  without.write(init, terminal)
  expect(without.serverMissing).not.toHaveBeenCalled()
})
it('verknüpft Aufrufe und Antworten über die Werkzeug-ID und überträgt keinen gelesenen Inhalt', () => {
  const { write, output, calls, trace } = setup()
  const grep = toolUse('g', 'Grep', { pattern: 'Wort' })
  const glob = toolUse('l', 'Glob', { pattern: '*.md' })
  write(
    init,
    partial({ ...read, input: {} }),
    assistant(read, grep, glob),
    assistant(read),
    toolResult('l'),
    toolResult('g', true),
    toolResult('r'),
    toolResult('r'),
    terminal
  )
  expect(output.end(exit)).toEqual({ kind: 'completed' })
  expect(calls.map(({ actionId, action, status, target }) => [actionId, action, status, target])).toEqual([
    ['r', 'read', 'running', '/repo/a.txt'],
    ['g', 'read', 'running', 'Wort'],
    ['l', 'read', 'running', '*.md'],
    ['l', 'read', 'completed', '*.md'],
    ['g', 'read', 'failed', 'Wort'],
    ['r', 'read', 'completed', '/repo/a.txt']
  ])
  expect(trace).toEqual([
    'init',
    'running',
    'running',
    'running',
    'l',
    'completed',
    'g',
    'failed',
    'r',
    'completed',
    'result'
  ])
  expect(JSON.stringify(calls)).not.toContain('privat')
})
it('behält Textteile in ihrer Reihenfolge und verdoppelt weder Deltas noch die Endantwort', () => {
  const { write, output, send } = setup()
  const delta = {
    session_id,
    uuid: 'first',
    type: 'stream_event',
    event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hal' } }
  }
  const complete = { ...assistant({ type: 'text', text: 'Hallo' }), uuid: 'echo' }
  output.read(line(init) + line(partial({ type: 'text', text: '' })) + line(delta).slice(0, 12))
  output.read(line(delta).slice(12))
  write(delta)
  write(
    complete,
    complete,
    { session_id, type: 'stream_event', event: { type: 'message_delta', delta: { stop_reason: 'tool_use' } } },
    assistant(read),
    toolResult('r'),
    assistant({ type: 'text', text: 'Fertig' }),
    terminal
  )
  expect(output.end(exit)).toEqual({ kind: 'completed' })
  expect(send.mock.calls).toEqual([['Hal'], ['lo'], ['Fertig']])
})
it('behält nach einem Zwischentext und einem Werkzeug auch die ungestreamte Schlussantwort', () => {
  const { write, output, send } = setup()
  const input = {
    session_id,
    type: 'user',
    message: {
      content: [
        { type: 'image', source: 'privat' },
        { type: 'text', text: 'privat' }
      ]
    }
  }
  write(init, input, assistant({ type: 'text', text: 'Ich lese.' }, read), toolResult('r'), terminal)
  expect(output.end(exit)).toEqual({ kind: 'completed' })
  expect(send.mock.calls).toEqual([['Ich lese.'], ['Fertig']])
})
it('trennt eine Rückfrage vom gelesenen Text und eine Dateiänderung vom Vorschlag', () => {
  const { write, output, calls } = setup('approval')
  write(
    editInit,
    assistant(toolUse('q', 'AskUserQuestion', { questions: [{ question: 'Weiter?' }] })),
    toolResult('q'),
    partial(edit),
    assistant(edit),
    toolResult('e'),
    assistant(toolUse('w', 'Write', { file_path: 'a.md', content: 'privat' })),
    toolResult('w'),
    terminal
  )
  expect(output.end(exit)).toEqual({ kind: 'completed' })
  expect(calls[0]).toMatchObject({ action: 'other', target: 'Weiter?' })
  expect(calls[2]).toMatchObject({
    action: 'file',
    actionId: 'e',
    target: '/repo/main.ts',
    status: 'running',
    provenance: 'proposal'
  })
  expect(calls[3]).toMatchObject({
    action: 'file',
    actionId: 'e',
    target: '/repo/main.ts',
    status: 'completed',
    provenance: 'provider'
  })
  expect(calls[5]).toMatchObject({ action: 'file', actionId: 'w', target: 'a.md', status: 'completed' })
  expect(JSON.stringify(calls)).not.toContain('privat')
})
it('beendet bei einer Ablehnung nur den Auftrag und lässt eine spätere erfolgreiche Ausführung gelten', () => {
  for (const later of [false, true]) {
    const { write, output, calls } = setup('approval')
    write(
      editInit,
      assistant(edit),
      { session_id, type: 'system', subtype: 'permission_denied', ...denial },
      toolResult('e', true)
    )
    if (later) write(assistant(read), toolResult('r'))
    write({ ...terminal, permission_denials: [denial] })
    expect(calls[1]?.status).toBe('declined')
    expect(output.end(exit)).toEqual(
      later ? { kind: 'completed' } : { kind: 'failed', reason: 'permission-required', reusable: true }
    )
  }
})
it('erkennt eine Ablehnung aus der eigenen Entscheidung und meldet auch Fehler an stdin', () => {
  const { write, output, calls, denied, result } = setup('approval')
  denied.mockReturnValue(true)
  write(editInit, assistant(edit), toolResult('e', true), {
    ...terminal,
    subtype: 'error_during_execution',
    is_error: true
  })
  expect(calls[1]?.status).toBe('declined')
  expect(result).toHaveBeenCalledOnce()
  expect(output.end({ ...exit, exitCode: 1 })).toMatchObject({ kind: 'failed', reusable: true })
})
it('schließt eine offene Aktion bei einem bestätigten Fehler oder einer Ablehnung aus dem Endergebnis', () => {
  for (const denied of [true, false]) {
    const { write, output, calls } = setup('approval')
    write(editInit, assistant(edit), { ...terminal, is_error: true, permission_denials: denied ? [denial] : [] })
    expect(calls[1]?.status).toBe(denied ? 'declined' : 'failed')
    expect(output.end(exit)).toMatchObject({ kind: 'failed', reusable: true })
  }
})
it('stoppt bei unbestätigten, fremden und widersprüchlichen Werkzeugmeldungen', () => {
  for (const data of [
    [partial(edit)],
    [assistant(edit)],
    [assistant(read), assistant({ ...read, name: 'Grep' })],
    [assistant(read), assistant({ ...read, input: { file_path: 'b.ts' } })],
    [assistant(toolUse('r', 'Read', {}))],
    [assistant(read)],
    [toolResult('x')],
    [assistant({ type: 'server_tool_use' })],
    [partial({ type: 'server_tool_use' })],
    [{ session_id: 'fremd', type: 'control_request' }],
    [assistant(read), { type: 'user', session_id, message: { content: [{ type: 'tool_result' }] } }]
  ]) {
    const { write, output, stop } = setup()
    write(init, ...data, terminal)
    expect(output.end(exit)).toEqual({ kind: 'connection-lost' })
    expect(stop).toHaveBeenCalledOnce()
  }
})
