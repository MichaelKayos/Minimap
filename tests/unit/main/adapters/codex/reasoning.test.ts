import { it, expect } from 'vitest'
import * as v from 'valibot'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { open, config, bound, setup } from './test-server'

// Überlegung aus dem Codex-App-Server (native-agent-sessions/56). Die Methodennamen stehen in turn.ts; die Form
// der Parameter (`delta`, Element `type: 'reasoning'`) ist wie bei `item/agentMessage/delta` angenommen und
// nicht durch eine Aufnahme belegt. Gezeigt wird die Zusammenfassung, nicht der Rohtext.
const input = v.parse(nativeStart, { sessionId: open.sessionId, runId: 'one', prompt: 'Test', references: [], config })
const reasoning = { type: 'reasoning', id: 'r1', summary: [], content: [] }

async function started() {
  const context = setup()
  await context.provider.open(open, context.emit)
  await context.provider.start(input)
  return context
}

it('meldet Beginn, Zusammenfassung und Ende der Überlegung vor dem Text', async () => {
  const { provider, events, latest } = await started()
  latest().send('item/started', { ...bound, item: reasoning })
  latest().send('item/reasoning/summaryPartAdded', { ...bound, itemId: 'r1', summaryIndex: 0 })
  latest().send('item/reasoning/summaryTextDelta', { ...bound, itemId: 'r1', delta: 'Erst lesen.' })
  latest().send('item/reasoning/summaryPartAdded', { ...bound, itemId: 'r1', summaryIndex: 1 })
  latest().send('item/reasoning/summaryTextDelta', { ...bound, itemId: 'r1', delta: 'Dann ändern.' })
  latest().send('item/reasoning/textDelta', { ...bound, itemId: 'r1', delta: 'Rohtext' })
  latest().send('item/completed', { ...bound, item: reasoning })
  latest().send('item/agentMessage/delta', { ...bound, delta: 'Antwort' })
  latest().send('turn/completed', { ...bound, turn: { id: 'turn', status: 'completed' } })
  expect(events.map((event) => (event.kind === 'reasoning' ? 'reasoning:' + event.text : event.kind))).toEqual([
    'started',
    'reasoning:',
    'reasoning:Erst lesen.',
    'reasoning:\n\nDann ändern.',
    'reasoning:',
    'text-delta',
    'completed'
  ])
  expect(events[1]).toMatchObject({ observedAt: expect.any(Number), sequence: 2 })
  provider.dispose()
})

it('überspringt fremde Formen ohne Verbindungsverlust und hält die Grenze des Antworttexts', async () => {
  const { provider, events, latest } = await started()
  latest().send('item/reasoning/summaryTextDelta', { ...bound, itemId: 'r1', delta: 7 })
  latest().send('item/reasoning/summaryTextDelta', { ...bound, itemId: 'r1', delta: '' })
  latest().send('item/reasoning/summaryTextDelta', { ...bound, itemId: 'r1', delta: 'x'.repeat(300000) })
  latest().send('item/reasoning/summaryTextDelta', { ...bound, itemId: 'r1', delta: 'mehr' })
  latest().send('turn/completed', { ...bound, turn: { id: 'turn', status: 'interrupted' } })
  const texts = events.flatMap((event) => (event.kind === 'reasoning' ? [event.text] : []))
  expect(texts.every((text) => text.length > 0 && text.length <= 100000)).toBe(true)
  expect(texts.join('')).toBe('x'.repeat(256 * 1024))
  expect(events.at(-1)?.kind).toBe('interrupted')
  provider.dispose()
})
