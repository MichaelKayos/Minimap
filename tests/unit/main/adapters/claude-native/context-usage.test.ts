import { it, expect, vi } from 'vitest'
import * as v from 'valibot'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { nativeSessionId } from '@src/shared/sessions/native-values'

const session_id = v.parse(nativeSessionId, '36aa5542-67da-4a14-9ee5-8e8a44ec4db9')
const counts = { input_tokens: 5, cache_read_input_tokens: 20, cache_creation_input_tokens: 11, output_tokens: 4 }
const assistant = { type: 'assistant', message: { model: 'main', content: 'Antwort', usage: counts } }
const compact = { type: 'system', subtype: 'compact_boundary' }
const report = { ...assistant, context_usage: { model: 'main', total_tokens: 201, raw_max_tokens: 200 } }
const stream = (event: object) => ({ type: 'stream_event', event })
function transcript(items: object[], modelUsage: unknown = { main: { contextWindow: 256 } }) {
  const usage = vi.fn()
  const output = readOutput(session_id, vi.fn(), vi.fn(), {
    profile: 'read-only',
    initialized: vi.fn(),
    control: vi.fn(),
    activity: vi.fn(),
    usage
  })
  const init = { type: 'system', subtype: 'init', tools: [] }
  const result = { type: 'result', subtype: 'success', is_error: false, result: 'Fertig', modelUsage, usage: counts }
  for (const item of [init, ...items, result]) output.read(JSON.stringify({ ...item, session_id }) + '\n')
  expect(output.end({ exitCode: 0, stderr: '' })).toEqual({ kind: 'completed' })
  return usage.mock.calls.flat()
}

it('bevorzugt den direkten Bericht als gemeldet, kennzeichnet berechnete Werte als geschätzt, lässt Überläufe sichtbar und setzt bei Verdichtung zurück', () => {
  expect(transcript([assistant, report, { ...compact, agent_id: 'other' }, compact])).toEqual([
    { used: 201, limit: 200, origin: 'reported' },
    null
  ])
  expect(transcript([assistant, compact])).toEqual([null])
  expect(transcript([compact, assistant])).toEqual([null, { used: 40, limit: 256, origin: 'estimated' }])
})

it('meldet die Verdichtung des Hauptlaufs vor dem Zurücksetzen der Messung, die eines Unteragenten nicht', () => {
  const calls: string[] = []
  const output = readOutput(session_id, vi.fn(), vi.fn(), {
    profile: 'read-only',
    initialized: vi.fn(),
    control: vi.fn(),
    activity: vi.fn(),
    usage: (value) => calls.push(value === null ? 'reset' : 'usage'),
    compacted: () => calls.push('compacted')
  })
  const lines = [{ type: 'system', subtype: 'init', tools: [] }, { ...compact, agent_id: 'other' }, compact]
  output.read(lines.map((item) => JSON.stringify({ ...item, session_id }) + '\n').join(''))
  expect(calls).toEqual(['compacted', 'reset'])
})

it('verwendet bei vorläufigen Blöcken die abschließenden Zähler, keine Zwischenstände', () => {
  const message = { ...assistant.message, stop_reason: null }
  const start = stream({ type: 'message_start', message })
  const end = stream({ type: 'message_delta', usage: { output_tokens: 9, cache_read_input_tokens: null } })
  expect(transcript([start, { ...assistant, message }, end])).toEqual([{ used: 45, limit: 256, origin: 'estimated' }])
  expect(transcript([start, { ...assistant, message }])).toEqual([])
  expect(transcript([start, compact, end])).toEqual([null])
  expect(transcript([start, { ...end, parent_tool_use_id: 'other' }])).toEqual([])
})

it('berücksichtigt nur die letzte Modelliteration und keine Verdichtungskosten', () => {
  const step = { type: 'message', input_tokens: 20, output_tokens: 2 }
  const multiple = (last: object) => ({
    ...assistant,
    message: { ...assistant.message, usage: { ...counts, iterations: [step, last] } }
  })
  expect(transcript([multiple(step)])).toEqual([{ used: 22, limit: 256, origin: 'estimated' }])
  expect(transcript([multiple({ ...step, type: 'compaction' })])).toEqual([])
})

it('ignoriert fehlende, fremde oder ungültige Werte ohne den Auftrag zu unterbrechen', () => {
  for (const patch of [
    { input_tokens: -1 },
    { input_tokens: Number.MAX_SAFE_INTEGER },
    { output_tokens: 0.2 },
    { cache_read_input_tokens: '10' }
  ]) {
    expect(transcript([{ ...assistant, message: { ...assistant.message, usage: { ...counts, ...patch } } }])).toEqual(
      []
    )
  }
  for (const models of [{ other: { contextWindow: 8000 } }, { main: { contextWindow: 0 } }, null])
    expect(transcript([assistant], models)).toEqual([])
  expect(
    transcript([
      { ...report, agent_id: 'agent' },
      { ...assistant, aborted: true }
    ])
  ).toEqual([])
  expect(transcript([])).toEqual([])
})
