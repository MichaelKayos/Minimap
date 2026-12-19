import { it, expect } from 'vitest'
import { parse } from 'valibot'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { conversation } from '@src/shared/contract/native'
import { createTimeline, grouped, type NativeRow } from '@src/renderer/src/sessions/native-timeline'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const config = { cwd: '/repo', model: 'm', profile: 'read-only', effort: null }
function setup() {
  const rows: NativeRow[] = []
  const timeline = createTimeline(rows)
  let sequence = 0
  function record(data: object) {
    const event = parse(nativeEvent, { sessionId, runId: 'one', sequence: ++sequence, ...data })
    timeline.activity(event)
    return event
  }
  const start = record({ kind: 'started', config })
  function report(tool: object) {
    return record({
      kind: 'tool',
      tool: { actionId: 'a', action: 'command', status: 'running', target: 'npm test', provenance: 'provider', ...tool }
    })
  }
  return { rows, record, report, timeline, start }
}

it('ersetzt Zwischenstände einschließlich der Dauer, auch bei Wiederholung und mehreren Patchdateien', () => {
  const { rows, record, report } = setup()
  report({ observedAt: 100 })
  report({ observedAt: 125, output: { text: 'Zeile', truncated: false } })
  report({ observedAt: 150, status: 'completed', exitCode: 0 })
  report({ observedAt: 180, status: 'completed', exitCode: 0 })
  for (const target of ['a.ts', 'b.ts']) report({ action: 'file', actionId: 'patch', target })
  report({ action: 'file', actionId: 'patch', target: 'a.ts', status: 'completed' })
  record({ kind: 'interrupted' })
  expect(rows).toMatchObject([
    { event: { sequence: 4, tool: { status: 'completed', durationMs: 50 } } },
    { event: { tool: { target: 'a.ts', status: 'completed' } } },
    { event: { tool: { target: 'b.ts', status: 'interrupted' } } },
    { event: { kind: 'interrupted' } }
  ])
})
it('wertet eine bestätigte Wiederholung nur im passenden Ordner und Lauf aus', () => {
  const { rows, record, report, timeline } = setup()
  report({ status: 'failed', exitCode: 1 })
  report({ status: 'completed', actionId: 'b', exitCode: 0, cwd: '/fremd' })
  report({ status: 'completed', actionId: 'c' })
  expect(rows.at(-1)).toMatchObject({ hadFailure: true, recovered: false })
  report({ status: 'completed', actionId: 'd', exitCode: 0 })
  record({ kind: 'completed' })
  expect(rows.at(-1)).toMatchObject({ hadFailure: false, recovered: true })
  timeline.reset()
  report({ status: 'failed', actionId: 'e', action: 'file' })
  report({ status: 'completed', actionId: 'f', exitCode: 0 })
  record({ kind: 'completed' })
  expect(rows.at(-1)).toMatchObject({ hadFailure: true, recovered: false })
})
it('gruppiert benachbarte Abfragen und trennt sie durch eine Korrektur', () => {
  const { rows, record, report } = setup()
  report({ action: 'read', actionId: 'a', target: 'a.ts' })
  report({ action: 'read', actionId: 'b', target: '*.ts', exploration: 'search' })
  record({ kind: 'steered', text: 'Nur Tests' })
  report({ exploration: 'read', actionId: 'c' })
  record({ kind: 'completed' })
  expect(grouped(rows)).toMatchObject([
    {
      kind: 'exploration',
      items: [{ event: { tool: { status: 'unknown' } } }, { event: { tool: { status: 'unknown' } } }]
    },
    { kind: 'user', text: 'Nur Tests' },
    { kind: 'exploration', items: [{ event: { tool: { status: 'unknown' } } }] },
    { kind: 'event' }
  ])
})
it('erhält kompakte Historien mit ausgesparten Zwischenständen', () => {
  const { start, report, record } = setup()
  const first = report({})
  report({ output: { text: '1', truncated: false } })
  record({ kind: 'context-usage', usage: null })
  const last = report({ status: 'completed' })
  const parseEvents = (events: object[]) =>
    parse(conversation.entries.history.item, { commandId: 'one', prompt: 'P', events })
  expect(parseEvents([start, first, last]).events).toEqual([start, first, last])
  expect(() => parseEvents([start, last, first])).toThrow()
})

it('fasst die Denkschritte eines Laufs in einer Zeile zusammen; Tokens bekommen keine (ollama-integration/08)', () => {
  const { rows, record } = setup()
  record({ kind: 'thinking-delta', text: 'Hm, ' })
  record({ kind: 'thinking-delta', text: 'erst lesen.' })
  record({ kind: 'usage', inputTokens: 146, outputTokens: 21 })
  expect(rows).toMatchObject([{ id: 'e2', kind: 'event', event: { kind: 'thinking-delta', text: 'Hm, erst lesen.' } }])
  record({ kind: 'failed', reason: 'step-limit', reusable: true })
  record({ kind: 'thinking-delta', text: 'Neu' })
  expect(rows.map((row) => row.kind === 'event' && row.event.kind)).toEqual([
    'thinking-delta',
    'failed',
    'thinking-delta'
  ])
})
