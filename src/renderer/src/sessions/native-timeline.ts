import type { NativeDraft } from '../../../shared/contract/native'
import type { NativeEvent } from '../../../shared/sessions/native-session'

type ToolEvent = Extract<NativeEvent, { kind: 'tool' }>
type Tool = ToolEvent['tool']
type EventRow = { id: string; kind: 'event'; event: NativeEvent; hadFailure: boolean; recovered?: boolean }
export type NativeRow =
  | {
      id: string
      kind: 'user' | 'assistant'
      references?: NativeDraft['references']
      cwd?: string | undefined
      text?: string
    }
  | EventRow

// Nur eine bestätigte Wiederholung desselben Befehls im selben Ordner kann dessen Fehler aufheben.
function checks() {
  const failures = new Set<string>()
  let recovered = false
  function report(item: Tool) {
    const repeatable = item.action === 'command' && !!item.target && !!item.cwd
    const key = repeatable ? JSON.stringify([item.cwd, item.target]) : item.actionId
    if (item.status === 'failed' || item.exitCode) failures.add(key)
    else if (repeatable && item.status === 'completed' && item.exitCode === 0 && failures.delete(key)) recovered = true
  }
  return { report, result: () => ({ hadFailure: failures.size > 0, recovered }) }
}

function update(previous: Tool, event: ToolEvent): ToolEvent {
  const item = event.tool
  const started = previous.observedAt
  if (started === undefined) return event
  if (item.status === 'running') return { ...event, tool: { ...item, observedAt: started } }
  if (item.durationMs !== undefined || item.observedAt === undefined) return event
  return { ...event, tool: { ...item, durationMs: Math.max(0, item.observedAt - started) } }
}

function ended(event: NativeEvent) {
  return (
    event.kind === 'completed' ||
    event.kind === 'interrupted' ||
    event.kind === 'failed' ||
    event.kind === 'connection-lost' ||
    event.kind === 'closed'
  )
}

export function createTimeline(rows: NativeRow[]) {
  const positions = new Map<string, number>()
  const running = new Set<number>()
  let cwd: Extract<NativeEvent, { kind: 'started' }>['config']['cwd'] | undefined
  let results = checks()
  function reset() {
    positions.clear()
    running.clear()
    results = checks()
    cwd = undefined
  }
  function stop(interrupted: boolean) {
    for (const index of running) {
      const row = rows[index]
      if (row?.kind !== 'event' || row.event.kind !== 'tool') continue
      const event = row.event
      rows[index] = {
        ...row,
        event: { ...event, tool: { ...event.tool, status: interrupted ? 'interrupted' : 'unknown' } }
      }
    }
    running.clear()
  }
  function place(event: ToolEvent) {
    const tool = event.tool
    // Ein Patch kann mehrere Dateien mit derselben Aktionskennung liefern.
    const key = JSON.stringify([event.runId, tool.actionId, tool.action, tool.action === 'file' ? tool.target : null])
    const index = positions.get(key) ?? rows.length
    const previous = rows[index]
    if (previous?.kind === 'event' && previous.event.kind === 'tool') {
      if (previous.event.tool.status !== 'running') return
      event = update(previous.event.tool, event)
    }
    if (!tool.cwd && cwd) event = { ...event, tool: { ...event.tool, cwd } }
    if (tool.status === 'running') running.add(index)
    else {
      running.delete(index)
      results.report(event.tool)
    }
    positions.set(key, index)
    rows[index] = { id: previous?.id ?? 'e' + event.sequence, kind: 'event', event, ...results.result() }
  }
  // Denkschritte eines Laufs in einer Zeile, eingeklappt im Chat (ollama-integration/08, G20).
  function think(event: Extract<NativeEvent, { kind: 'thinking-delta' }>) {
    const last = rows.at(-1)
    if (last?.kind === 'event' && last.event.kind === 'thinking-delta' && last.event.runId === event.runId)
      rows[rows.length - 1] = { ...last, event: { ...last.event, text: last.event.text + event.text } }
    else rows.push({ id: 'e' + event.sequence, kind: 'event', event, ...results.result() })
  }
  function activity(event: NativeEvent) {
    // Kontext und Tokens stehen unter dem Eingabefeld, nicht im Verlauf (ollama-integration/08, G21).
    if (event.kind === 'context-usage' || event.kind === 'usage') return
    if (event.kind === 'thinking-delta') return think(event)
    if (event.kind === 'started') {
      reset()
      cwd = event.config.cwd
      return
    }
    if (event.kind === 'steered') {
      rows.push({ kind: 'user', id: 's' + event.sequence, text: event.text, cwd })
      return
    }
    if (event.kind === 'tool') return place(event)
    if (ended(event)) stop(event.kind === 'interrupted')
    rows.push({ id: 'e' + event.sequence, kind: 'event', event, ...results.result() })
  }
  return { activity, reset }
}

type Group = { id: string; kind: 'exploration'; items: EventRow[] }
export function grouped(rows: NativeRow[]) {
  const result: (NativeRow | Group)[] = []
  for (const row of rows) {
    if (
      row.kind === 'event' &&
      row.event.kind === 'tool' &&
      (row.event.tool.action === 'read' || row.event.tool.exploration)
    ) {
      const previous = result.at(-1)
      if (previous?.kind === 'exploration') previous.items.push(row)
      else result.push({ id: 'group-' + row.id, kind: 'exploration', items: [row] })
    } else result.push(row)
  }
  return result
}
