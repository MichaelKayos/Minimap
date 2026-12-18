import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { nativeStart } from '@src/shared/sessions/native-provider'
import type { MailToolHandler } from '@src/main/ports/native-agent-provider'
import { setup, open, config, bound } from './test-server'

const request = 'item/tool/call'
const call = { ...bound, callId: 'call-one', tool: 'minimap_sessions', arguments: {} }
const turn = parse(nativeStart, { sessionId: open.sessionId, runId: 'run', config, references: [], prompt: 'Frage' })
const target = { kind: 'session', sessionId: 'ba638516-ddc6-4b28-a440-bb2c0cd5545b' }
const child = { kind: 'new', name: 'Test', role: 'QA' }

async function connected(version = '0.175.0') {
  const { provider, binary, emit, latest } = setup()
  binary.version = version
  const handler = vi.fn<MailToolHandler>().mockResolvedValue({ value: 'Rückmeldung' })
  const binding = provider.bindMail?.(handler)
  await provider.open(open, emit)
  await provider.start(turn)
  return { provider, handler, binding, ...latest() }
}

it('meldet nur die Werkzeuge dieses Gesprächs an und sendet den Council-Auftrag über den bestätigten Lauf', async () => {
  const { sent, send, handler, provider } = await connected()
  expect(provider.supportsMail?.(open.sessionId)).toBe(true)
  expect(sent.find((item) => item['method'] === 'initialize')?.['params']).toMatchObject({
    capabilities: { experimentalApi: true }
  })
  expect(sent.find((item) => item['method'] === 'thread/start')?.['params']).toMatchObject({
    dynamicTools: [{ name: 'minimap_sessions' }, { name: 'minimap_status' }, { name: 'minimap_send' }]
  })
  const args = { text: 'Risiken?', targets: [target, child] }
  send(request, { ...call, tool: 'minimap_send', arguments: args }, 81)
  await vi.waitFor(() =>
    expect(sent).toContainEqual({
      id: 81,
      result: { success: true, contentItems: [{ type: 'inputText', text: 'Rückmeldung' }] }
    })
  )
  expect(handler).toHaveBeenCalledExactlyOnceWith({
    sessionId: open.sessionId,
    runId: turn.runId,
    callId: call.callId,
    action: { kind: 'send', ...args }
  })
  send(request, call, 82)
  expect(sent.at(-1)).toMatchObject({ id: 82, error: { code: -32601 } })
  expect(handler).toHaveBeenCalledTimes(1)
  provider.dispose()
})

it('bindet die Statusabfrage an den Absender und reicht Ablehnungsgründe ohne Rohfehler zurück', async () => {
  const { sent, send, handler, provider, binding } = await connected()
  handler.mockResolvedValueOnce({ reason: 'permission-required' }).mockRejectedValueOnce(Error('intern'))
  const id = 'c222d0cb-b49e-4404-b42b-de8f4735f995'
  send(request, { ...call, tool: 'minimap_status', arguments: { id } }, 90)
  send(request, { ...call, callId: 'two' }, 91)
  await vi.waitFor(() => expect(sent).toContainEqual({ id: 91, result: { success: false, errorMessage: 'failed' } }))
  expect(handler.mock.calls[0]?.[0].action).toEqual({ kind: 'status', id })
  expect(sent).toContainEqual({
    id: 90,
    result: { success: false, contentItems: [{ type: 'inputText', text: 'permission-required' }] }
  })
  binding?.dispose()
  send(request, { ...call, callId: 'three' }, 92)
  expect(provider.supportsMail?.(open.sessionId)).toBe(false)
  expect(handler).toHaveBeenCalledTimes(2)
  provider.dispose()
})

it('weist fremde, gefälschte und veraltete Aufrufe ab und behandelt Text nie als Auftrag', async () => {
  const { sent, send, handler, provider } = await connected()
  const invalid = [
    { threadId: 'other' },
    { turnId: 'other' },
    { tool: 'other' },
    { namespace: 'other' },
    { arguments: { sessionId: target.sessionId } },
    { tool: 'minimap_send', arguments: { text: 'Auftrag', targets: [target], from: 'fake' } },
    { tool: 'minimap_send', arguments: { text: 'Auftrag', targets: [{ ...child, profile: 'workspace' }] } },
    { tool: 'minimap_send', arguments: { text: ' ', targets: [target] } }
  ]
  for (const [index, item] of invalid.entries()) {
    send(request, { ...call, ...item }, 20 + index)
    expect(sent.at(-1)).toMatchObject({ id: 20 + index, error: { code: -32601 } })
  }
  send('item/agentMessage/delta', { ...bound, delta: JSON.stringify(call) })
  send('turn/completed', { ...bound, turn: { id: 'turn', status: 'completed' } })
  send(request, call, 40)
  expect(handler).not.toHaveBeenCalled()
  provider.dispose()
})

it('bietet bei ungeprüfter Werkzeugversion weiter den normalen Chat an', async () => {
  const { sent, send, handler, provider } = await connected('0.176.0')
  expect(provider.supportsMail?.(open.sessionId)).toBe(false)
  expect(sent.find((item) => item['method'] === 'thread/start')?.['params']).not.toHaveProperty('dynamicTools')
  send(request, call, 51)
  expect(handler).not.toHaveBeenCalled()
  expect(sent.at(-1)).toMatchObject({ id: 51, error: { code: -32601 } })
  provider.dispose()
})
