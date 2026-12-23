import { it, expect } from 'vitest'
import { parse } from 'valibot'
import { nativeStart, nativeSteer } from '@src/shared/sessions/native-provider'
import { config, open, setup, bound } from './test-server'
it('lenkt den gebundenen Codex-Lauf um und sendet weder Freigaben noch Werkzeuge', async () => {
  const { provider, emit, latest, events } = setup()
  await provider.open(open, emit)
  const input = parse(nativeStart, { sessionId: open.sessionId, runId: 'one', prompt: 'Test', references: [], config })
  await provider.start(input)
  const steer = parse(nativeSteer, { sessionId: open.sessionId, runId: 'one', text: 'Nimm die vorhandene API.' })
  expect(await provider.steer?.(steer)).toEqual({ value: true })
  expect(latest().sent.at(-1)).toMatchObject({
    method: 'turn/steer',
    params: { threadId: 'thread', expectedTurnId: 'turn', input: [{ type: 'text', text: steer.text }] }
  })
  expect(events.at(-1)).toMatchObject({ kind: 'steered', text: steer.text, runId: 'one' })
  latest().send('turn/completed', { ...bound, turn: { id: 'turn', status: 'completed' } })
  expect(await provider.steer?.(steer)).toHaveProperty('reason', 'wrong-run')
})

it('entfernt Steuerzeichen im Umlenktext wie beim Start und lehnt einen Text nur aus Steuerzeichen ab', async () => {
  const { provider, emit, latest, events } = setup()
  await provider.open(open, emit)
  await provider.start(
    parse(nativeStart, { sessionId: open.sessionId, runId: 'one', prompt: 'Test', references: [], config })
  )
  const steer = (text: string) =>
    provider.steer?.(parse(nativeSteer, { sessionId: open.sessionId, runId: 'one', text }))
  expect(await steer('\u001b[33mNimm\r die API.\r\n')).toEqual({ value: true })
  expect(latest().sent.at(-1)).toMatchObject({
    method: 'turn/steer',
    params: { input: [{ type: 'text', text: '[33mNimm die API.\n' }] }
  })
  expect(events.at(-1)).toMatchObject({ kind: 'steered', text: '[33mNimm die API.\n' })
  const sent = latest().sent.length
  expect(await steer('\u0000\u0007')).toEqual({ reason: 'invalid-input' })
  expect(latest().sent).toHaveLength(sent)
})
