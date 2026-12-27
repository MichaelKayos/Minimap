import { it, expect } from 'vitest'
import { parse } from 'valibot'
import { storedNativeEvent } from '@src/shared/sessions/native-session'
import { conversation } from '@src/shared/contract/native'
import { createTimeline, grouped, groupSummary, type NativeRow } from '@src/renderer/src/sessions/native-timeline'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const config = { cwd: '/repo', model: 'm', profile: 'read-only', effort: null }
function setup() {
  const rows: NativeRow[] = []
  const timeline = createTimeline(rows)
  let sequence = 0
  function record(data: object) {
    // Gelesen wie aus dem Journal: so kommen auch Altformen (`thinking-delta`) durch.
    const event = parse(storedNativeEvent, { sessionId, runId: 'one', sequence: ++sequence, ...data })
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

it('gruppiert benachbarte Dateiänderungen, Befehle bleiben einzeln mit ihrem Befund', () => {
  const { rows, record, report } = setup()
  report({ action: 'file', actionId: 'f1', target: 'src/a.ts', status: 'completed' })
  report({ action: 'file', actionId: 'f2', target: 'src/b.ts', status: 'failed' })
  report({ actionId: 'c1', status: 'failed', exitCode: 1 })
  report({ actionId: 'c2', status: 'failed', exitCode: 1 })
  report({ action: 'file', actionId: 'f3', target: 'src/c.ts', status: 'completed' })
  record({ kind: 'completed' })
  expect(grouped(rows)).toMatchObject([
    {
      kind: 'changes',
      items: [{ event: { tool: { target: 'src/a.ts' } } }, { event: { tool: { target: 'src/b.ts' } } }]
    },
    { kind: 'event', event: { tool: { actionId: 'c1' } } },
    { kind: 'event', event: { tool: { actionId: 'c2' } } },
    { kind: 'changes', items: [{ event: { tool: { target: 'src/c.ts' } } }] },
    { kind: 'event', event: { kind: 'completed' } }
  ])
})
it('bewahrt bei einer erneuten Prüfung den ersten Befund mit Exit-Code und Ausgabe', () => {
  const { rows, record, report } = setup()
  const output = { text: 'FAIL parse.test.ts:12', truncated: false }
  report({ actionId: 'first', status: 'failed', exitCode: 1, output })
  report({ actionId: 'first', status: 'completed', exitCode: 0 })
  report({ actionId: 'again', status: 'completed', exitCode: 0 })
  record({ kind: 'completed' })
  expect(grouped(rows)).toMatchObject([
    { kind: 'event', event: { tool: { actionId: 'first', status: 'failed', exitCode: 1, output } } },
    { kind: 'event', event: { tool: { actionId: 'again', status: 'completed', exitCode: 0 } } },
    { kind: 'event', event: { kind: 'completed' }, recovered: true }
  ])
})
it('fasst eine Gruppe nie als erledigt zusammen, solange ein Fehler oder Unbekanntes darin steht', () => {
  const { rows, report } = setup()
  report({ action: 'file', actionId: 'f1', target: 'a.ts', status: 'completed' })
  report({ action: 'file', actionId: 'f2', target: 'b.ts', status: 'failed' })
  report({ action: 'file', actionId: 'f3', target: 'c.ts' })
  const [group] = grouped(rows)
  if (group?.kind !== 'changes') throw new Error('keine Gruppe')
  expect(groupSummary(group.items)).toEqual({ total: 3, done: 2, state: 'failed', issues: ['b.ts'] })
  expect(groupSummary(group.items.slice(0, 1))).toEqual({ total: 1, done: 1, state: 'completed', issues: [] })
  expect(groupSummary([group.items[0]!, group.items[2]!])).toEqual({ total: 2, done: 1, state: 'running', issues: [] })
})

it('zeigt gespeicherte Denkschritte von Ollama (`thinking-delta`) als eine Überlegung; Tokens bekommen keine Zeile', () => {
  const { rows, record } = setup()
  record({ kind: 'thinking-delta', text: 'Hm, ' })
  record({ kind: 'thinking-delta', text: 'erst lesen.' })
  record({ kind: 'usage', inputTokens: 146, outputTokens: 21 })
  expect(rows).toEqual([
    { id: 'r2', kind: 'reasoning', text: 'Hm, erst lesen.', redacted: false, state: 'running', durationMs: 0 }
  ])
  record({ kind: 'failed', reason: 'step-limit', reusable: true })
  record({ kind: 'thinking-delta', text: 'Neu' })
  expect(rows.map((row) => (row.kind === 'event' ? row.event.kind : row.kind))).toEqual([
    'reasoning',
    'failed',
    'reasoning'
  ])
  expect(rows[0]).toMatchObject({ state: 'interrupted' })
})
