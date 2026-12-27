/**
 * Checks eines PRs aus Policies, Läufen und externen Status (azure-devops/07), nach der Tabelle im Plan. Was der Dienst
 * nicht oder unvollständig nennt, gilt nie als bestanden: `complete` ist dann `false`.
 */
import type { PlatformCheck } from '../../shared/pr-checks'
import type { AzureOrigin } from '../../shared/azure-devops/origin'
import {
  POLICIES_AT_ONCE,
  RUNS_AT_ONCE,
  type AzureAnswer,
  type AzureDevOps,
  type AzurePolicy,
  type AzurePullRequest,
  type AzureRun,
  type AzureStatus
} from '../ports/azure-devops'
import { oneLine } from './outside-text'

type State = PlatformCheck['state']
interface AzureChecks {
  items: PlatformCheck[]
  complete: boolean
}

type States = Readonly<Record<string, State>>
const policyStates: States = {
  approved: 'passed',
  rejected: 'failed',
  broken: 'failed',
  queued: 'running',
  running: 'running',
  notApplicable: 'not-applicable'
}
const runResults: States = {
  succeeded: 'passed',
  failed: 'failed',
  partiallySucceeded: 'failed',
  canceled: 'failed'
}
const runningStates: readonly string[] = ['inProgress', 'cancelling', 'postponed', 'notStarted']
const statusStates: States = {
  succeeded: 'passed',
  failed: 'failed',
  error: 'failed',
  pending: 'running',
  notApplicable: 'not-applicable'
}

/** Ein Wort des Dienstes, das nicht in der Tabelle steht, ist unbekannt. */
const stateOf = (states: States, word = ''): State =>
  (Object.hasOwn(states, word) ? states[word] : undefined) ?? 'unknown'

function runState({ status, result }: AzureRun): State {
  if (runningStates.includes(status)) return 'running'
  return status === 'completed' ? stateOf(runResults, result) : 'unknown'
}

function grouped<T, K>(rows: readonly T[], key: (row: T) => K): T[][] {
  const groups = new Map<K, T[]>()
  for (const row of rows) groups.set(key(row), [...(groups.get(key(row)) ?? []), row])
  return [...groups.values()]
}
const newest = <T extends { id: number }>(rows: readonly T[]): T | undefined =>
  rows.reduce<T | undefined>((last, row) => (last && last.id > row.id ? last : row), undefined)

interface Pipeline {
  name: string
  state: State
  runs: Set<number>
}

/** Je Pipeline zählt der neueste Lauf zum jetzigen Merge-Commit; ältere sagen nichts über ihn. */
function pipelinesOf(rows: readonly AzureRun[], mergeCommit: string | undefined): Pipeline[] {
  return grouped(rows, ({ pipeline }) => pipeline.id).map((runs) => {
    const current = newest(runs.filter(({ commit }) => mergeCommit !== undefined && commit === mergeCommit))
    const state = current ? runState(current) : mergeCommit === undefined ? 'unknown' : 'stale'
    return { name: oneLine(runs[0]?.pipeline.name ?? ''), state, runs: new Set(runs.map(({ id }) => id)) }
  })
}

/** Nennt eine Policy den Build eines Laufs, ist beides ein Check; bestanden ist er nur, wenn beide es sind. */
function withPolicies(policies: readonly AzurePolicy[], pipelines: readonly Pipeline[]): PlatformCheck[] {
  const named = new Set<Pipeline>()
  const items = policies.map((policy): PlatformCheck => {
    const own = stateOf(policyStates, policy.status)
    const pipeline = pipelines.find(({ runs }) => policy.runId !== undefined && runs.has(policy.runId))
    if (pipeline && own !== 'not-applicable') named.add(pipeline)
    const state = pipeline && own === 'passed' ? pipeline.state : own
    return { name: oneLine(policy.name) || pipeline?.name || '–', state, required: policy.required }
  })
  const rest = pipelines.filter((pipeline) => !named.has(pipeline))
  return [...items, ...rest.map(({ name, state }) => ({ name: name || '–', state }))]
}

/** Ein Dienst meldet denselben Status mehrmals; der letzte gilt, und nur für den Push, zu dem er gehört. */
function statusChecks(rows: readonly AzureStatus[], iteration: number | null | undefined): PlatformCheck[] {
  return grouped(rows, ({ name }) => name).flatMap((group) => {
    const last = newest(group)
    if (!last) return []
    const state = stateOf(statusStates, last.state)
    const old = last.iteration !== undefined && last.iteration !== iteration
    const counted = old && state !== 'not-applicable'
    return [{ name: oneLine(last.name) || '–', state: counted ? (iteration ? 'stale' : 'unknown') : state }]
  })
}

const rowsOf = <T>(answer: AzureAnswer<T[]>): T[] => ('value' in answer ? answer.value : [])
const whole = (answer: AzureAnswer<unknown[]>, limit = Infinity): boolean =>
  'value' in answer && answer.value.length < limit

export async function readChecks(
  azure: AzureDevOps,
  origin: AzureOrigin,
  pr: AzurePullRequest,
  signal: AbortSignal
): Promise<AzureChecks> {
  /** Die Nummer des letzten Pushs ist nur zu lesen, wenn ein Status eine nennt. */
  async function external() {
    const statuses = await azure.pullRequestStatuses(origin, origin.repository, pr.number, signal)
    const bound = rowsOf(statuses).some(({ iteration }) => iteration !== undefined)
    const iteration = bound
      ? await azure.pullRequestIteration(origin, origin.repository, pr.number, signal)
      : { value: null }
    return { statuses, iteration }
  }
  const [{ statuses, iteration }, policies, runs] = await Promise.all([
    external(),
    azure.pullRequestPolicies(origin, pr.number, signal),
    azure.pullRequestRuns(origin, pr.number, signal)
  ])
  // Die Nummer eines PRs kann in einem anderen Repository noch einmal vorkommen, etwa bei Pipelines für GitHub.
  const own = rowsOf(runs).filter(
    ({ repositoryId }) => !repositoryId || !pr.repositoryId || repositoryId === pr.repositoryId
  )
  const items = [
    ...withPolicies(rowsOf(policies), pipelinesOf(own, pr.mergeCommit)),
    ...statusChecks(rowsOf(statuses), 'value' in iteration ? iteration.value : undefined)
  ]
  const complete =
    whole(policies, POLICIES_AT_ONCE) && whole(runs, RUNS_AT_ONCE) && whole(statuses) && 'value' in iteration
  return { items, complete }
}
