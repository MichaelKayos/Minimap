/**
 * Ein Lauf in Kurzform (checks/10): Stand, Schritte mit ihrer Dauer und Ausgaben, für Aufrufer, die eine Antwort brauchen
 * statt des Stroms `workflows.watch-runs` mit seinem ganzen Journal. Alles folgt aus den Prüfpunkten. Rein.
 */
import * as v from 'valibot'
import type { MonitoredRun } from '../contract/workflow-runs'
import { holdReasonSchema } from './journal'
import { haltedFor } from './halt'

type Run = MonitoredRun['run']
type State = Run['checkpoints'][number]['state']

/** So viele Läufe oder Schritte nennt eine Antwort höchstens. */
export const REPORT_ROWS = 100
/** So viele Zeichen eines Textes nennt eine Antwort; bei längeren das Ende, dort steht bei Befehlen das Ergebnis. */
const VALUE_LENGTH = 8000
const ENDED: readonly State['status'][] = ['completed', 'stopped', 'cancelled', 'failed', 'rejected']

const time = v.number()
const runStatus = v.picklist([
  'running',
  'waiting',
  'blocked',
  'completed',
  'paused',
  'stopped',
  'cancelled',
  'failed',
  'rejected'
])
export const runSummarySchema = v.object({
  runId: v.string(),
  workflow: v.object({ id: v.string(), name: v.string(), version: v.optional(v.string()) }),
  status: runStatus,
  startedAt: time,
  endedAt: v.optional(time),
  /** Ohne die Zeit, in der Minimap den Lauf anhielt; ein offener zählt bis jetzt. */
  durationMs: time,
  /** Davon hat er gewartet, statt zu arbeiten: auf einen Menschen, einen freien Ordner oder ein Ereignis. */
  waitedMs: time,
  /** Der Prüfpunkt, den das Steuern des Laufs verlangt. */
  sequence: v.number(),
  /** Warum er gerade nicht weitergeht. */
  blockedBy: v.optional(holdReasonSchema),
  /** Die Nummer des Pull Requests, dessen Ereignis ihn startete. */
  pull: v.optional(v.string()),
  /** Genau dieser Commit wurde geprüft, in einem eigenen Worktree. */
  commit: v.optional(v.string()),
  /** Der Worktree, in dem er arbeitet, wenn es nicht der Ordner der Umgebung ist. */
  worktree: v.optional(v.string()),
  /** Der Lauf, der diesen aufrief. */
  calledBy: v.optional(v.string())
})
export type RunSummary = v.InferOutput<typeof runSummarySchema>

const stepSchema = v.object({
  invocationId: v.number(),
  nodeId: v.string(),
  name: v.optional(v.string()),
  /** `ended`: nicht mehr offen, aber auch nicht erledigt, etwa abgebrochen. */
  state: v.picklist(['running', 'waiting', 'unknown', 'failed', 'rejected', 'completed', 'ended']),
  startedAt: time,
  endedAt: v.optional(time),
  durationMs: time,
  /** Die Frage, auf die er wartet. */
  questionId: v.optional(v.string()),
  /** Was ein Mensch darauf wählte und warum. */
  decision: v.optional(v.picklist(['accept', 'reject', 'revise'])),
  evidence: v.optional(v.string())
})
export const runReportSchema = v.object({
  run: runSummarySchema,
  steps: v.array(stepSchema),
  /** Es gibt weitere Schritte; `after` nimmt die Kennung des letzten. */
  more: v.boolean(),
  values: v.record(v.string(), v.union([v.string(), v.number(), v.boolean()])),
  /** Diese Werte sind gekürzt; geblieben ist ihr Ende. */
  shortened: v.array(v.string())
})
export type RunReport = v.InferOutput<typeof runReportSchema>
type Step = v.InferOutput<typeof stepSchema>

/** Die Zeit von `from` bis zum Prüfpunkt `last` oder bis `now`, ohne jeden Halt. */
function worked(run: Run, from: number, to: number, last = run.checkpoints.length) {
  const upTo = { checkpoints: run.checkpoints.slice(0, last) }
  return Math.max(0, to - from - haltedFor(upTo, from, to))
}

/** Die Zeit bis `to`, in der er weder arbeitete noch von Minimap angehalten war; ein Halt steht immer als `paused`. */
function waited({ checkpoints }: Run, to: number): number {
  const still = checkpoints.reduce((sum, { at, state }, index) => {
    const until = checkpoints[index + 1]?.at ?? to
    return state.status === 'running' ? sum : sum + Math.max(0, until - at)
  }, 0)
  return Math.max(0, still - haltedFor({ checkpoints }, checkpoints[0]?.at ?? to, to))
}

export function summarizeRun({ run }: Pick<MonitoredRun, 'run'>, now: number): RunSummary | undefined {
  const [first] = run.checkpoints
  const last = run.checkpoints.at(-1)
  if (!first || !last) return undefined
  const { id, name, version } = run.definition
  const over = ENDED.includes(last.state.status)
  return {
    runId: run.runId,
    workflow: { id, name, version },
    status: last.state.status,
    startedAt: first.at,
    ...(over && { endedAt: last.at }),
    durationMs: worked(run, first.at, over ? last.at : now),
    waitedMs: waited(run, over ? last.at : now),
    sequence: last.sequence,
    ...(last.blockedBy && { blockedBy: last.blockedBy }),
    ...(run.pull && { pull: run.pull.number }),
    ...(run.pull?.commit && { commit: run.pull.commit }),
    ...(run.worktree && { worktree: run.worktree }),
    ...(run.source?.kind === 'call' && { calledBy: run.source.runId })
  }
}

/** Der Schritt zu einem Auftrag, den der Prüfpunkt an der Stelle `at` ausgab. */
function stepOf(run: Run, at: number, invocationId: number, now: number): Step | undefined {
  const issued = run.checkpoints[at]
  const openIn = (state: State) => state.pending.find((one) => one.invocationId === invocationId)
  const task = issued && openIn(issued.state)
  if (!task) return undefined
  const { nodeId } = task
  const name = run.definition.nodes.find((node) => node.id === nodeId)?.name
  const settled = run.checkpoints.findIndex(({ state }, index) => {
    const status = index > at ? openIn(state)?.status : 'running'
    return status !== 'running' && status !== 'waiting'
  })
  const { decision, evidence } =
    run.checkpoints.find((point) => point.kind === 'answer' && point.invocationId === invocationId) ?? {}
  const base = {
    ...{ invocationId, nodeId, name, startedAt: issued.at },
    ...(decision && { decision }),
    ...(evidence && { evidence })
  }
  const current = openIn(run.checkpoints.at(-1)!.state)
  if (settled < 0)
    return {
      ...base,
      state: current?.status ?? 'running',
      durationMs: worked(run, issued.at, now),
      ...(current?.questionId && { questionId: current.questionId })
    }
  const end = run.checkpoints[settled]!
  const done = end.state.completed.includes(nodeId) ? 'completed' : 'ended'
  return {
    ...base,
    state: current?.status ?? done,
    endedAt: end.at,
    durationMs: worked(run, issued.at, end.at, settled + 1)
  }
}

/** `after`: nur die Schritte nach diesem Auftrag. */
export function reportRun(monitored: MonitoredRun, now: number, after = 0): RunReport | undefined {
  const { run } = monitored
  const summary = summarizeRun(monitored, now)
  const last = run.checkpoints.at(-1)
  if (!summary || !last) return undefined
  const steps = run.checkpoints
    .flatMap(({ issued }, at) => issued.map((id) => (id > after ? stepOf(run, at, id, now) : undefined)))
    .filter((step) => step !== undefined)
    .toSorted((a, b) => a.invocationId - b.invocationId)
  const shortened: string[] = []
  const values = Object.entries(last.state.values).map(([key, value]): [string, typeof value] => {
    if (typeof value !== 'string' || value.length <= VALUE_LENGTH) return [key, value]
    shortened.push(key)
    return [key, value.slice(-VALUE_LENGTH)]
  })
  return {
    run: summary,
    steps: steps.slice(0, REPORT_ROWS),
    more: steps.length > REPORT_ROWS,
    values: Object.fromEntries(values),
    shortened
  }
}
