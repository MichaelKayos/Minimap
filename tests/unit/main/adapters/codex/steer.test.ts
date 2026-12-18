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
