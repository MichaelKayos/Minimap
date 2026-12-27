/**
 * Merge bei Azure DevOps (azure-devops/11, ADR 0058). Der Dienst nimmt ihn nur an und schließt später ab: Gemergt ist
 * der PR erst, wenn er beim Nachlesen `completed` ist. Jeder Versuch liest darum zuerst nach. Bei `queued` kann schon ein
 * Abschluss laufen: Dann geht nichts hinaus. Wird der probeweise Merge währenddessen fertig, macht derselbe Klick weiter.
 */
import type { AzureOrigin } from '../../shared/azure-devops/origin'
import { allPassed } from '../../shared/pr-checks'
import type { PrMerging } from '../../shared/pr-remote'
import type { AzureDevOps, AzurePullRequest } from '../ports/azure-devops'
import type { AzurePullRequestWrites } from '../ports/azure-pull-request-writes'
import { readChecks } from './pull-request-checks'
import {
  accountProblem,
  branchOf,
  ownPullRequest,
  refused,
  sameOrigin,
  sent,
  writeProblem,
  type Written
} from './pull-request-shape'

interface Parts {
  azure: AzureDevOps
  writes: Pick<AzurePullRequestWrites, 'complete'>
  pause: (ms: number) => Promise<unknown>
  /** Millisekunden einer Uhr, die nur vorwärts geht. */
  now: () => number
}
type Merged = Written<null>
type Read = Written<AzurePullRequest>

/** So lange wartet ein Klick insgesamt auf den Dienst, vor und nach dem Schreiben zusammen; er hält dabei die Sperre des Projekts. */
const WAIT_MS = 15_000
const PAUSE_MS = 1500

/** Zwischen den bestätigten Branches beim bestätigten Commit. */
const confirmed = (row: AzurePullRequest, { head, branch, target }: PrMerging): boolean =>
  row.head === head && branchOf(row.source) === branch && branchOf(row.target) === target

/** Verworfen oder abgeschlossen; `undefined`, solange der PR offen ist. */
function endOf(row: AzurePullRequest, request: PrMerging): Merged | undefined {
  if (row.status === 'completed') return confirmed(row, request) ? { value: null } : { reason: 'stale' }
  return row.status === 'abandoned' ? { reason: 'blocked' } : undefined
}

/** Womit der eigene Merge ausging; `undefined`, solange er läuft. Gilt nur für das, was nach dem Schreiben gelesen ist. */
function outcomeOf(row: AzurePullRequest, request: PrMerging): Merged | undefined {
  const end = endOf(row, request)
  if (end) return end
  if (row.mergeStatus === 'rejectedByPolicy') return { reason: 'blocked' }
  return row.mergeStatus === 'conflicts' || row.mergeStatus === 'failure' ? { reason: 'conflict' } : undefined
}

/** Ob der probeweise oder ein angenommener Merge noch läuft. */
const running = ({ mergeStatus = 'notSet' }: AzurePullRequest): boolean => ['queued', 'notSet'].includes(mergeStatus)

/**
 * Bei diesen Worten darf ein Merge hinausgehen. `rejectedByPolicy` und `failure` sind das Ergebnis eines früheren
 * Versuchs und bleiben stehen, bis jemand neu mergt; die Checks sind trotzdem zu bestehen, und der Dienst prüft neu.
 */
const SENDABLE: readonly (string | undefined)[] = ['succeeded', 'rejectedByPolicy', 'failure']

/** Was vor dem Schreiben gegen den gelesenen PR spricht, oder dass er schon gemergt ist. */
function refusalOf(row: AzurePullRequest, request: PrMerging): Merged | undefined {
  const end = endOf(row, request)
  if (end) return end
  if (row.draft || row.labels.includes('blocked')) return { reason: 'blocked' }
  if (!confirmed(row, request)) return { reason: 'stale' }
  if (row.mergeStatus === 'conflicts') return { reason: 'conflict' }
  return running(row) || SENDABLE.includes(row.mergeStatus) ? undefined : { reason: 'blocked' }
}

/**
 * Das Nachlesen eines Klicks: Jeder Aufruf wartet und liest einmal, bis `WAIT_MS` verbraucht ist. Dann bricht auch der
 * laufende Abruf ab. Ohne lesbare Antwort kommt `undefined`: Das sagt nichts über den Merge, und der nächste Abruf könnte
 * wieder lange dauern.
 */
function createRereading({ pause, now }: Pick<Parts, 'pause' | 'now'>, signal: AbortSignal) {
  let left = WAIT_MS
  return async (read: (signal: AbortSignal) => Promise<Read>): Promise<AzurePullRequest | undefined> => {
    if (signal.aborted || left <= 0) return
    const started = now()
    const rest = Math.min(PAUSE_MS, left)
    await pause(rest)
    const spent = () => Math.max(now() - started, rest)
    if (spent() >= left) {
      left = 0
      return
    }
    const deadline = new AbortController()
    const timer = setTimeout(() => deadline.abort(), left - spent())
    try {
      const row = await read(AbortSignal.any([signal, deadline.signal]))
      return 'value' in row ? row.value : undefined
    } catch {
      return
    } finally {
      clearTimeout(timer)
      left -= spent()
    }
  }
}

/**
 * Mergt den bestätigten Commit. Der Dienst lehnt nur einen bewegten Head ab, kein bewegtes Ziel. Die Spitze des Ziels
 * liest dieser Weg darum zuletzt und allein. Bewegt sich das Ziel zwischen diesem Abruf und dem Merge beim Dienst, geht er
 * trotzdem durch; dieses Fenster bleibt.
 */
export async function merge(
  { azure, writes, pause, now }: Parts,
  origin: AzureOrigin,
  request: PrMerging,
  signal: AbortSignal
): Promise<Merged> {
  const { number, head, base, branch, target, account, strategy } = request
  const { repository } = origin

  const reread = createRereading({ pause, now }, signal)
  const read = (until: AbortSignal): Promise<Read> => ownPullRequest(azure, origin, number, until)

  /** Liest nach, bis `decide` etwas weiß oder die Frist um ist. */
  async function settled<T>(
    first: AzurePullRequest,
    decide: (row: AzurePullRequest) => T | undefined
  ): Promise<T | { reason: 'merge-pending' }> {
    let row: AzurePullRequest | undefined = first
    while (row) {
      const known = decide(row)
      if (known) return known
      row = await reread(read)
    }
    return { reason: 'merge-pending' }
  }

  /** Der PR, sobald ein Merge hinausgehen darf; sonst, was dagegen spricht oder dass er schon gemergt ist. */
  const ready = (first: AzurePullRequest): Promise<Merged | { row: AzurePullRequest }> =>
    settled(first, (row) => refusalOf(row, request) ?? (running(row) ? undefined : { row }))

  /** Nach dem Schreiben: wie der Merge ausging, oder dass er noch läuft. */
  const finished = (first: AzurePullRequest): Promise<Merged> => settled(first, (row) => outcomeOf(row, request))

  /** Direkt vor dem Schreiben: Beide Spitzen und das Konto sind noch die bestätigten, die des Ziels zuletzt. */
  async function moved(row: AzurePullRequest): Promise<Merged | undefined> {
    const tip = (name: string) => azure.branchTip(origin, repository, name, signal)
    const [again, source, problem] = await Promise.all([
      read(signal),
      row.fork ? { value: head } : tip(branch),
      accountProblem(azure, origin, account, signal)
    ])
    if ('reason' in again) return again
    if ('reason' in source) return refused(source.reason)
    const late = await ready(again.value)
    if (!('row' in late)) return late
    // Nach einem Warten wären Checks, Spitze und Konto alt: Der nächste Klick prüft sie neu.
    if (late.row !== again.value) return { reason: 'merge-pending' }
    if (source.value !== head || late.row.mergeCommit !== row.mergeCommit) return { reason: 'stale' }
    if (problem) return problem
    const into = await tip(target)
    if ('reason' in into) return refused(into.reason)
    return into.value === base ? undefined : { reason: 'stale' }
  }

  if (!sameOrigin(origin, request) || !account) return { reason: 'forbidden' }
  const row = await read(signal)
  if ('reason' in row) return row
  const first = await ready(row.value)
  if (!('row' in first)) return first
  const checks = await readChecks(azure, origin, first.row, signal)
  if (!checks.complete || !allPassed(checks.items)) return { reason: 'blocked' }
  const late = await moved(first.row)
  if (late) return late
  const at = { connection: origin, repository, number }
  const answer = await sent(() => writes.complete(at, { head, strategy }, signal))
  return 'reason' in answer ? writeProblem(answer.reason) : finished(answer.value)
}
