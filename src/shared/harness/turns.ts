import { diffPreview } from '../sessions/native-diff'
import { runMeter } from '../sessions/native-meter'
import { maskText } from '../util/mask-secrets'
import * as v from 'valibot'
import type { NativeEvent } from '../sessions/native-session'
import type { HistoryEntry } from '../session'

export const logLimit = 100
const step = v.object({
  kind: v.picklist(['tool', 'permission', 'steer', 'context', 'subagent', 'block', 'call']),
  name: v.string(),
  state: v.string(),
  output: v.string(),
  at: v.optional(v.number()),
  action: v.optional(v.picklist(['command', 'file', 'read', 'other'])),
  duration: v.optional(v.number())
})
const row = v.object({
  key: v.string(),
  session: v.string(),
  provider: v.string(),
  ordinal: v.number(),
  at: v.nullable(v.number()),
  status: v.picklist(['completed', 'active', 'interrupted', 'failed', 'unknown']),
  tools: v.number(),
  revision: v.number(),
  metrics: v.optional(
    v.object({
      duration: v.nullable(v.number()),
      tokens: v.nullable(v.number()),
      cost: v.nullable(v.number()),
      model: v.string(),
      failures: v.number()
    })
  )
})
const turn = v.object({
  omitted: v.optional(v.boolean()),
  archivedDiffs: v.optional(v.number()),
  changes: v.optional(v.array(diffPreview)),
  incomplete: v.optional(v.boolean()),
  failure: v.optional(v.string()),
  startedAt: v.optional(v.number()),
  firstOutput: v.optional(v.number()),
  ...row.entries,
  meter: v.optional(runMeter),
  endedAt: v.optional(v.number()),
  sampledAt: v.optional(v.number()),
  costUSD: v.optional(v.number()),
  prefix: v.optional(v.string()),
  prompt: v.string(),
  output: v.string(),
  references: v.array(v.string()),
  steps: v.array(step),
  model: v.string(),
  profile: v.string(),
  inputTokens: v.nullable(v.number()),
  outputTokens: v.nullable(v.number()),
  truncated: v.boolean()
})
export const turnSnapshot = v.object({ rows: v.array(row), detail: v.nullable(turn), more: v.boolean() })
export type Turn = v.InferOutput<typeof turn>
export type TurnRow = v.InferOutput<typeof row>
export type TurnSnapshot = v.InferOutput<typeof turnSnapshot>
type Step = v.InferOutput<typeof step>

export function summary(events: readonly NativeEvent[], running: boolean) {
  const tools = new Set<string>()
  let status: TurnRow['status'] = running ? 'active' : 'unknown'
  for (const event of events) {
    if (event.kind === 'tool') tools.add(event.tool.actionId)
    if (event.kind === 'completed' || event.kind === 'failed' || event.kind === 'interrupted') status = event.kind
  }
  return { status, tools: tools.size, revision: events.at(-1)?.sequence ?? 0 }
}
function elapsed(start?: number, end?: number) {
  return start !== undefined && end !== undefined && end >= start ? end - start : undefined
}
function toolStart(end: number | undefined, duration: number | undefined, running: boolean) {
  if (running) return end
  if (end !== undefined && duration !== undefined && end >= duration) return end - duration
  return undefined
}
function toolStep(
  tool: Extract<NativeEvent, { kind: 'tool' }>['tool'],
  previous: Step | undefined,
  time: number | undefined
): Step {
  const end = tool.observedAt ?? time
  const duration = tool.durationMs ?? elapsed(previous?.at, tool.status === 'running' ? undefined : end)
  const at = previous?.at ?? toolStart(end, duration, tool.status === 'running')
  return {
    kind: 'tool',
    name: maskText(tool.target ?? tool.action).slice(0, 512),
    state: tool.provenance === 'proposal' ? 'proposal' : tool.status,
    output: maskText(tool.output?.text ?? tool.diff?.text ?? ''),
    duration,
    at,
    action: tool.action
  }
}
function blockText(block: Extract<NativeEvent, { kind: 'block' }>['block']) {
  if (block.type === 'markdown') return block.text
  if (block.type === 'code') return block.code
  return block.alt
}
function collect(events: readonly NativeEvent[], observed: Record<string, number>) {
  const steps = new Map<string, Step>()
  for (const e of events) {
    const at = observed[e.sequence]
    if (e.kind === 'tool') {
      const key = 'tool:' + e.tool.actionId
      steps.set(key, toolStep(e.tool, steps.get(key), at))
    }
    if (e.kind === 'requested')
      steps.set('ask:' + e.request.requestId, {
        kind: 'permission',
        at,
        name: maskText(e.request.subject),
        state: 'pending',
        output: ''
      })
    if (e.kind === 'resolved') {
      const item = steps.get('ask:' + e.requestId)
      if (item) {
        item.state = e.decision
        item.duration = elapsed(item.at, at)
      }
    }
    if (e.kind === 'steered')
      steps.set('steer:' + e.sequence, { kind: 'steer', at, name: '', state: '', output: maskText(e.text) })
    if (e.kind === 'block' && e.block.author === 'agent')
      steps.set('block:' + e.block.blockId, {
        kind: 'block',
        at,
        name: e.block.type,
        state: e.block.status,
        output: maskText(blockText(e.block))
      })
  }
  return [...steps.values()]
}
export function responseText(events: readonly NativeEvent[], steps?: Step[]) {
  const deltas = events.flatMap((e) => (e.kind === 'text-delta' ? [e.text] : [])).join('')
  if (deltas) return deltas
  return (steps ?? collect(events, {}))
    .filter((s) => s.kind === 'block')
    .map((s) => s.output)
    .join('\n\n')
}
export function nativeTurn(
  info: TurnRow,
  prompt: string,
  references: string[],
  events: readonly NativeEvent[],
  observed: Record<string, number> = {}
): Turn {
  const start = events.find((e) => e.kind === 'started')
  const usage = events.findLast((e) => e.kind === 'usage')
  const end = events.findLast((e) => e.kind === 'completed' || e.kind === 'failed' || e.kind === 'interrupted')
  const steps = collect(events, observed)
  const firstText = events.find((e) => e.kind === 'text-delta' || (e.kind === 'block' && e.block.author === 'agent'))
  const output = responseText(events, steps)
  return {
    ...info,
    startedAt: start && observed[start.sequence],
    firstOutput: firstText && observed[firstText.sequence],
    failure: end?.kind === 'failed' ? end.reason : undefined,
    sampledAt: info.status === 'active' ? Date.now() : undefined,
    endedAt: end && observed[end.sequence],
    costUSD: usage?.costUSD,
    meter: usage?.meter,
    prompt: maskText(prompt).slice(0, 100000),
    references: references.map(maskText),
    model: start?.config.model ?? '',
    profile: start?.config.profile ?? '',
    inputTokens: usage?.inputTokens ?? null,
    outputTokens: usage?.outputTokens ?? null,
    steps: steps.slice(0, 150).map((step) => ({ ...step, output: step.output.slice(0, 4096) })),
    output: maskText(output).slice(0, 100000),
    truncated:
      steps.length > 150 ||
      steps.some((step) => step.output.length > 4096) ||
      output.length > 100000 ||
      prompt.length > 100000 ||
      events.some((e) => e.kind === 'tool' && (e.tool.output?.truncated || e.tool.diff?.coverage === 'partial'))
  }
}

function terminalStep(item: Extract<HistoryEntry, { kind: 'tool' }>): Step {
  return { kind: item.subagent ? 'subagent' : 'tool', name: maskText(item.name), state: 'unknown', output: '' }
}
/** Terminals liefern eine geordnete Historie ohne Zeitstempel oder Laufkennungen.
 * Nur Nachrichten der angeforderten Seite in die Darstellung übernehmen. */
export function terminalTurns(session: string, provider: string, history: HistoryEntry[], through?: number): Turn[] {
  const turns: Turn[] = []
  const starts = history.flatMap((item, i) => (item.kind === 'message' && item.role === 'user' ? [i] : []))
  const end = Math.min(starts.length, through ?? starts.length)
  const first = Math.max(0, end - logLimit)
  const page = history.slice(starts[first] ?? history.length, starts[end])
  for (const item of page) {
    if (item.kind === 'message' && item.role === 'user') {
      const ordinal = first + turns.length + 1
      turns.push({
        key: JSON.stringify([session, ordinal]),
        session,
        provider,
        ordinal,
        at: null,
        status: 'unknown',
        tools: 0,
        revision: 0,
        prompt: maskText(item.text),
        output: '',
        model: '',
        profile: '',
        inputTokens: null,
        outputTokens: null,
        steps: [],
        references: [],
        truncated: false
      })
      continue
    }
    const current = turns.at(-1)
    if (!current) continue
    if (item.kind === 'tool') {
      current.tools++
      current.steps.push(terminalStep(item))
    } else current.output += (current.output ? '\n\n' : '') + maskText(item.text)
    current.revision++
  }
  return turns.reverse()
}
