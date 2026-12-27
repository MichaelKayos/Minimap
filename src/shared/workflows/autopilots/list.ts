/**
 * Die Autopiloten eines Projekts aus dem, was es schon gibt (workflows/76): Die Bibliothek nennt die Workflows, die
 * Aktivierung sagt an oder ausgesetzt, die Läufe sagen, was gerade geschieht. Ein eigenes Modell gibt es nicht.
 */
import type { MonitoredRun, TriggerStatus } from '../../contract/workflow-runs'
import { haltOf } from '../halt'
import type { HoldReason } from '../journal'
import type { WorkflowDefinition } from '../model'
import { newestPublished } from '../newest-version'
import { carriesPull } from '../trigger-events'
import { automaticQuestion, triggerOf, type Trigger } from '../triggers'
import type { Entry } from './library'

type Activation = TriggerStatus['entries'][number]
type Run = MonitoredRun['run']

/** Der laufende oder letzte Lauf eines Autopiloten. */
export interface AutopilotRun {
  readonly id: string
  readonly phase: 'running' | 'needs-you' | 'halted' | 'finished' | 'stopped'
  /** Was den Lauf anhält, bis du dich kümmerst. */
  readonly blockedBy: HoldReason | undefined
  /** Die Nummer des Pull Requests, der ihn auslöste. */
  readonly pull: number | undefined
  /** Der Beginn, bei einem beendeten Lauf sein Ende. */
  readonly at: number
}

export interface Autopilot {
  readonly id: string
  /** Die neueste veröffentlichte Fassung. */
  readonly entry: Entry
  readonly trigger: Trigger
  readonly draft: Entry | undefined
  readonly activation: Activation | undefined
  /** `halted`: Minimap hält seinen Lauf für eine Fastlane an (workflows/90); `paused` heißt ausgesetzt. */
  readonly state: 'waiting' | 'running' | 'needs-you' | 'halted' | 'paused' | 'off'
  /** Warum er ausgesetzt ist; `check`, wenn die Aktivierung keinen Grund nennt. */
  readonly reason?: Activation['reason'] | 'check'
  readonly run: AutopilotRun | undefined
}

/** Ausgesetzt heißt aus, bis ein Mensch zustimmt. */
export const isOn = ({ state }: Pick<Autopilot, 'state'>): boolean => state !== 'off' && state !== 'paused'

export const listensToPulls = (trigger: Trigger): boolean => trigger.kind === 'event' && carriesPull(trigger.event)

/** Das Startfeld, das der Auslöser mit der Nummer des Pull Requests füllt. */
export function pullField(definition: WorkflowDefinition): string | undefined {
  const trigger = triggerOf(definition)
  if (trigger?.kind !== 'event' || !listensToPulls(trigger)) return undefined
  return Object.entries(trigger.inputs ?? {}).find(([, source]) => source === 'number')?.[0]
}

/** Ältere Läufe kennen die Nummer nur aus den Eingaben, die der Auslöser aus dem Ereignis füllt. */
function pullOf({ definition, checkpoints, pull }: Run): number | undefined {
  if (pull) return Number(pull.number)
  const field = pullField(definition)
  return Number(field && checkpoints[0]?.state.initial['start.' + field]) || undefined
}

/** Was ein Lauf gerade tut. */
export function phaseOf(run: Run): AutopilotRun['phase'] {
  const last = run.checkpoints.at(-1)
  const state = last?.state
  if (state?.status === 'running') return 'running'
  if (state?.status === 'completed') return 'finished'
  if (!state || state.status === 'stopped' || state.status === 'cancelled') return 'stopped'
  // Der Takt setzt ihn fort, sobald das Fenster wieder da ist (workflows/74).
  if (last?.blockedBy === 'window') return 'running'
  // Minimap hält ihn an und setzt ihn selbst fort (workflows/84).
  if (haltOf(run)) return 'halted'
  // Ein Warteknoten auf Zeit oder ein Ereignis braucht niemanden.
  const observed = state.pending.every(({ questionId }) => questionId && automaticQuestion(questionId))
  return state.status === 'waiting' && observed ? 'running' : 'needs-you'
}

function describeRun(run: Run): AutopilotRun {
  const phase = phaseOf(run)
  const ended = phase === 'finished' || phase === 'stopped'
  const last = run.checkpoints.at(-1)
  return {
    id: run.runId,
    phase,
    blockedBy: phase === 'needs-you' ? last?.blockedBy : undefined,
    at: (ended ? last : run.checkpoints[0])?.at ?? 0,
    pull: pullOf(run)
  }
}

const ORDER = ['needs-you', 'running', 'halted'] as const

/** Was dich braucht, geht vor dem, was läuft, das vor dem Angehaltenen und das vor dem letzten beendeten Lauf. */
function currentRun(id: string, items: readonly MonitoredRun[]): AutopilotRun | undefined {
  const runs = items
    .filter(({ run }) => run.occurrence && run.definition.id === id)
    .map(({ run }) => describeRun(run))
    .sort((a, b) => b.at - a.at)
  const active = ORDER.map((wanted) => runs.find(({ phase }) => phase === wanted))
  return active.find((run) => run !== undefined) ?? runs.at(0)
}

function stateOf(
  entry: Entry,
  activation: Activation | undefined,
  run: AutopilotRun | undefined
): Pick<Autopilot, 'state' | 'reason'> {
  if (!activation) return { state: 'off' }
  if (activation.version !== entry.version) return { state: 'paused', reason: 'version' }
  if (activation.status === 'paused') return { state: 'paused', reason: activation.reason ?? 'check' }
  if (activation.status === 'waiting' || run?.phase === 'needs-you') return { state: 'needs-you' }
  return { state: run?.phase === 'running' || run?.phase === 'halted' ? run.phase : 'waiting' }
}

/**
 * Jeder Workflow, dessen neueste veröffentlichte Fassung einen anderen Auslöser als „von Hand“ hat, nach Namen. Ein
 * archivierter Entwurf nimmt ihn heraus: So entfernt die Ansicht einen.
 */
export function listAutopilots(
  items: readonly Entry[],
  activations: readonly Activation[],
  runs: readonly MonitoredRun[]
): Autopilot[] {
  const ids = new Set(items.filter(({ version }) => version).map(({ id }) => id))
  const rows = [...ids].flatMap((id): Autopilot[] => {
    const entry = newestPublished(items, id)
    const draft = items.find((item) => item.id === id && !item.version)
    if (!entry?.trigger || entry.trigger.kind === 'manual' || draft?.archived) return []
    const activation = activations.find((row) => row.id === id)
    const run = currentRun(id, runs)
    return [{ id, entry, trigger: entry.trigger, draft, activation, run, ...stateOf(entry, activation, run) }]
  })
  return rows.sort((a, b) => a.entry.name.localeCompare(b.entry.name))
}
