import type { NativeDraft } from '../../../shared/contract/native'
import type { NativeEvent } from '../../../shared/sessions/native-session'
import { createBlockPlacement, type BlockRow } from './native-block-timeline'
import { createReasoningPlacement, type ReasoningRow } from './native-reasoning-timeline'
import type { AnswerRow } from './native-answer-timeline'

type ToolEvent = Extract<NativeEvent, { kind: 'tool' }>
type Tool = ToolEvent['tool']
type EventRow = { id: string; kind: 'event'; event: NativeEvent; hadFailure: boolean; recovered?: boolean }
/** Eine Frage oder ein Nachsteuern des Nutzers, mit dem Text, den der Verlauf zeigt. */
type UserRow = {
  id: string
  kind: 'user'
  text: string
  references?: NativeDraft['references']
  cwd?: string | undefined
}
export type NativeRow = UserRow | AnswerRow | EventRow | BlockRow | ReasoningRow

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
  const blocks = createBlockPlacement(rows)
  const reasoning = createReasoningPlacement(rows)
  function reset() {
    blocks.reset()
    reasoning.reset()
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
  function activity(event: NativeEvent) {
    // Kontext und Tokens stehen unter dem Eingabefeld, nicht im Verlauf (ollama-integration/08, G21).
    if (event.kind === 'context-usage' || event.kind === 'usage') return
    // Eine Überlegung oder ein Textfragment ist hier erledigt; den Text schreibt die Antwort (native-answer-timeline).
    if (reasoning.observe(event)) return
    if (event.kind === 'started') {
      reset()
      blocks.start(event)
      cwd = event.config.cwd
      return
    }
    if (event.kind === 'steered') {
      rows.push({ kind: 'user', id: 's' + event.sequence, text: event.text, cwd })
      return
    }
    if (event.kind === 'tool') return place(event)
    if (event.kind === 'block') return blocks.place(event)
    if (ended(event)) {
      stop(event.kind === 'interrupted')
      blocks.stop(event.kind === 'interrupted')
    }
    rows.push({ id: 'e' + event.sequence, kind: 'event', event, ...results.result() })
  }
  return { activity, reset }
}

/** Gleichartige Aktionen in Folge: Abfragen im Projekt oder Dateiänderungen (native-agent-sessions/48). */
type Group<Kind extends string> = { id: string; kind: Kind; items: EventRow[] }
export type ActionGroup = Group<'exploration'> | Group<'changes'>

function groupKind(row: NativeRow): ActionGroup['kind'] | undefined {
  if (row.kind !== 'event' || row.event.kind !== 'tool') return undefined
  const tool = row.event.tool
  if (tool.action === 'read' || tool.exploration) return 'exploration'
  return tool.action === 'file' ? 'changes' : undefined
}

/** Befehle bleiben einzeln: Ihr Befund mit Ordner, Exit-Code und Ausgabe ist der Reproduktionsweg. */
export function grouped(rows: NativeRow[]) {
  const result: (NativeRow | ActionGroup)[] = []
  for (const row of rows) {
    const kind = groupKind(row)
    if (!kind || row.kind !== 'event') {
      result.push(row)
      continue
    }
    const previous = result.at(-1)
    if (previous?.kind === kind) previous.items.push(row)
    else result.push({ id: 'group-' + row.id, kind, items: [row] })
  }
  return result
}

type GroupState = Tool['status']
/**
 * Der Stand einer Gruppe: Ein Fehler oder ein unbekannter Ausgang bestimmt ihn vor allem anderen; ein Fehler nennt
 * sein Ziel, damit er auch eingeklappt erreichbar bleibt. Erledigt heißt nur, dass alles abgeschlossen ist.
 */
export function groupSummary(items: readonly EventRow[]) {
  const tools = items.flatMap((item) => (item.event.kind === 'tool' ? [item.event.tool] : []))
  const done = tools.filter((tool) => tool.status !== 'running').length
  const troubled = tools.filter((tool) => tool.status !== 'running' && tool.status !== 'completed')
  const state: GroupState = troubled[0]?.status ?? (done < items.length ? 'running' : 'completed')
  const failed = troubled.filter((tool) => tool.status === 'failed' || !!tool.exitCode)
  return { total: items.length, done, state, issues: failed.flatMap((tool) => (tool.target ? [tool.target] : [])) }
}
