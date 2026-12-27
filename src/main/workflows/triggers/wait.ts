/**
 * Warteknoten ohne Session (architecture/129): Ein Zeitgeber bleibt an der Uhr (`tick`). Ein Ereignis weckt die
 * übrigen, die Prüfung entscheidet wie beim Auslöser: Kurzformen mit Zustand lesen ihn danach einmal und vergleichen
 * mit dem Stempel der Frage; `kind: 'event'` merkt sich als Stempel den Cursor beim Warten und nimmt das erste passende
 * Ereignis danach. Beim Öffnen der Umgebung einmal derselbe Vergleich, für `kind: 'event'` über `events.since`.
 */
import * as v from 'valibot'
import { eventIdSchema, type EventId } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'
import {
  observedWaitSchema,
  waitMarker as marker,
  automaticQuestion,
  detects,
  type ObservedWait
} from '../../../shared/workflows/triggers'
import { wakes, wakesOf } from '../../../shared/workflows/trigger-events'
import type { WorkflowExecutor } from '../executor'
import type { TriggerSources } from './sources'
import { waitsForDecision } from './decision-wait'
import type { createWorkflowRuns } from '../runs'
import type { createDispatch } from '../monitor/dispatch'
import type { WindowConnection } from '../../ports/connection'
import { haltedFor } from '../../../shared/workflows/halt'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { matchesEvent } from './events'
import { scanWait } from './wait-journal'
import { openPoint } from './open-point'

/** Wann ein Warteknoten geprüft wird: von der Uhr, von einem Ereignis oder einmal beim Öffnen. */
type WaitCheck = { kind: 'tick' } | { kind: 'open' } | { kind: 'event'; event: CoreEvent }

type WaitSources = TriggerSources & {
  environment: string
  all?: WorkflowRun[]
  next?: Map<string, EventId>
  previous?: Map<string, EventId>
  owns?: () => boolean
}

async function eventReady(
  sources: WaitSources,
  wait: ObservedWait,
  stamp: string,
  check: WaitCheck,
  key: string,
  all: WorkflowRun[]
) {
  const parsed = v.safeParse(eventIdSchema, stamp)
  const cursor = parsed.success ? parsed.output : undefined
  const matches = (event: CoreEvent) => matchesEvent(sources, sources.environment, wait, cursor, event, all)
  if (check.kind === 'event') return matches(check.event) ? check.event : false
  const start = sources.previous?.get(key) ?? (check.kind === 'open' ? cursor : undefined)
  if (!start || !sources.since) return false
  const result = await scanWait(start, sources.since, matches)
  if ('match' in result) return result.match
  if (result.reason === 'limit') sources.next?.set(key, result.cursor)
  return false
}

/** Die Uhr eines Zeitgebers steht still, solange Minimap den Lauf anhält (workflows/84). */
function elapsed(sources: WaitSources, run: WorkflowRun, minutes: number, id: string) {
  const parsed = v.safeParse(marker, id)
  if (!parsed.success) return false
  const { due } = parsed.output
  const now = sources.now()
  return now >= due + haltedFor(run, due - minutes * 60000, now)
}

async function ready(
  sources: WaitSources,
  wait: Exclude<ObservedWait, { kind: 'timer' }>,
  id: string,
  check: WaitCheck,
  key: string,
  all: WorkflowRun[]
) {
  const parsed = v.safeParse(marker, id)
  if (!parsed.success) return false
  const { stamp } = parsed.output
  if (wait.kind === 'event') return eventReady(sources, wait, stamp, check, key, all)
  if (check.kind === 'tick') return false
  if (check.kind === 'event' && !wakes(check.event, wakesOf(wait, sources.environment))) return false
  const current = await sources.read(wait)
  return current !== undefined && detects(wait.kind, stamp, current)
}

async function stampOf(sources: TriggerSources, wait: ObservedWait) {
  if (wait.kind === 'timer') return ''
  if (wait.kind === 'event') return sources.latest?.() ?? ''
  return sources.read(wait)
}

/** Eine Entscheidung (`decision-wait.ts`) liest der Port der Interaktionsseiten, nicht dieser Ausführer. */
export function waitExecutor(sources: TriggerSources): WorkflowExecutor {
  return {
    available: (node) => node.kind === 'human' && node.settings?.['wait'] !== undefined && !waitsForDecision(node),
    async execute({ node, command, questionId }) {
      const parsed = v.safeParse(observedWaitSchema, node.settings?.['wait'])
      if (!parsed.success) return { value: { kind: 'reject' } }
      const wait = parsed.output
      if (command.kind === 'resume') {
        if (!questionId || !automaticQuestion(questionId) || command.answer !== 'observed')
          return { value: { kind: 'reject' } }
        return { value: { kind: 'complete' } }
      }
      const stamp = await stampOf(sources, wait)
      if (stamp === undefined) return { value: { kind: 'fail' } }
      const due = wait.kind === 'timer' ? sources.now() + wait.minutes * 60000 : 0
      return { value: { kind: 'ask', questionId: JSON.stringify({ wait: true, stamp, due }) } }
    }
  }
}

type Pending = WorkflowRun['checkpoints'][number]['state']['pending'][number]

function waitKey(pending: Pending) {
  return JSON.stringify([pending.runId, pending.invocationId, pending.revision, pending.questionId])
}

export function questionOf(run: WorkflowRun, item: Pending) {
  if (item.status !== 'waiting' || !item.questionId || !automaticQuestion(item.questionId)) return
  const node = run.definition.nodes.find((n) => n.id === item.nodeId)
  const wait = v.safeParse(observedWaitSchema, node?.settings?.['wait'])
  if (wait.success) return { id: item.questionId, key: waitKey(item), wait: wait.output }
}

function cursorOf(id: string) {
  const question = v.safeParse(marker, id)
  if (!question.success) return
  const cursor = v.safeParse(eventIdSchema, question.output.stamp)
  return cursor.success ? cursor.output : undefined
}

/** Nach einer Antwort ist der Prüfpunkt veraltet. Die restlichen Wartefragen
 * erst mit dem nächsten frischen Stand prüfen, auch über weitere Takte hinweg. */
function defer(sources: WaitSources, run: WorkflowRun, pending: Pending[], check: WaitCheck) {
  for (const item of pending) {
    const question = questionOf(run, item)
    if (question?.wait.kind !== 'event') continue
    const cursor = sources.previous?.get(question.key) ?? (check.kind === 'tick' ? undefined : cursorOf(question.id))
    if (cursor) sources.next?.set(question.key, cursor)
  }
}

/** Zwischen Journallesung und Antwort kann ein anderer Zweig den Prüfpunkt
 * fortgeschrieben haben. Nur dieselbe offene Frage einmal erneut versuchen. */
function answer(runs: ReturnType<typeof createWorkflowRuns>, pending: Pending, questionId: string, sequence: number) {
  const { runId, revision, invocationId } = pending
  const command = { kind: 'answer' as const, runId, revision, invocationId, questionId, answer: 'observed' }
  const result = runs.apply(command, sequence)
  if (!result || !('reason' in result) || result.reason !== 'conflict') return result
  const current = runs.get(runId)
  if ('reason' in current) return result
  const last = current.run.checkpoints.at(-1)
  if (!last || last.state.status === 'paused') return result
  const waiting = last.state.pending.some((row) => row.status === 'waiting' && waitKey(row) === waitKey(pending))
  return waiting ? runs.apply(command, last.sequence) : result
}

export async function resumeWaits(
  sources: WaitSources,
  run: WorkflowRun,
  runs: ReturnType<typeof createWorkflowRuns>,
  accept: ReturnType<typeof createDispatch>['accept'],
  page: WindowConnection | undefined,
  check: WaitCheck
) {
  const last = openPoint(run)
  if (!last) return
  for (const [index, pending] of last.state.pending.entries()) {
    const question = questionOf(run, pending)
    if (!question) continue
    const { wait, id, key } = question
    const match =
      wait.kind === 'timer'
        ? check.kind === 'tick' && elapsed(sources, run, wait.minutes, id)
        : await ready(sources, wait, id, check, key, sources.all ?? [run])
    if (!match || sources.owns?.() === false) continue
    if (typeof match !== 'boolean' && sources.accepts?.(match) === false) continue
    accept(answer(runs, pending, question.id, last.sequence), page)
    defer(sources, run, last.state.pending.slice(index + 1), check)
    return
  }
}
