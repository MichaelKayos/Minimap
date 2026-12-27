/**
 * Koppeln, Kommentieren und Übertragen der Beschreibung bei Azure DevOps (azure-devops/10, ADR 0058). Direkt vor dem
 * Schreiben liest alles noch einmal nach: Der PR muss der bestätigte sein, zuletzt kommt das Konto, verglichen über seine
 * Kennung. Steht der Text schon beim Dienst, gilt er als zugestellt; so entsteht nach einem unbekannten Ausgang kein
 * zweiter Kommentar, auch nach einem Neustart.
 */
import type { AzureOrigin } from '../../shared/azure-devops/origin'
import { sameText, type PrInteraction, type PrPairing } from '../../shared/pr-remote'
import type { prInteractionReasons } from '../../shared/pr-source'
import type { PullRequest } from '../../shared/pull-requests'
import type { AzureDevOps, AzureThread } from '../ports/azure-devops'
import { DESCRIPTION_LIMIT, type AzurePullRequestWrites, type AzureWritten } from '../ports/azure-pull-request-writes'
import { cleaned } from './outside-text'
import {
  accountProblem,
  baseOf,
  branchOf,
  ownPullRequest,
  refused,
  sameOrigin,
  sent,
  shownPullRequest
} from './pull-request-shape'

type Reason = (typeof prInteractionReasons)[number] | 'unavailable'
type Done<T> = { value: T } | { reason: Reason }
type Comment = Extract<PrInteraction, { op: 'comment' }>
type Description = Exclude<PrInteraction, { op: 'comment' }>

/** Was sich an der Anfrage ablehnen lässt, ohne den Dienst zu fragen. */
function refusalOf(origin: AzureOrigin, request: PrInteraction): Reason | undefined {
  if (!sameOrigin(origin, request) || !request.account) return 'forbidden'
  if (request.op === 'comment') return request.body.trim() ? undefined : 'invalid'
  return request.op === 'push' && request.local.length > DESCRIPTION_LIMIT ? 'too-long' : undefined
}

/** Ob derselbe Text vom selben Konto schon dasteht: am Anfang eines allgemeinen Threads oder als Antwort in diesem. */
function delivered(threads: readonly AzureThread[], { account, body, reply }: Comment): boolean {
  const fresh = reply === null
  return threads
    .filter(({ id, place }) => (fresh ? place === undefined : id === reply))
    .some(({ root, comments }) =>
      comments.some(({ id, author, text }) => (id === root) === fresh && author.id === account && sameText(text, body))
    )
}

/** Das Ergebnis des Aufrufs, der schreibt: Unbekannt ist der Ausgang auch bei einer Antwort mit anderem Inhalt. */
async function written<T>(call: () => Promise<AzureWritten<T>>, expected: (value: T) => boolean): Promise<Done<null>> {
  const answer = await sent(call)
  if ('value' in answer) return expected(answer.value) ? { value: null } : { reason: 'maybe-written' }
  return answer.reason === 'maybe-written' ? { reason: answer.reason } : refused(answer.reason)
}

export function createInteractions(azure: AzureDevOps, writes: AzurePullRequestWrites) {
  /** Der PR beim bestätigten Commit. */
  async function current(origin: AzureOrigin, number: number, head: string, signal: AbortSignal) {
    const row = await ownPullRequest(azure, origin, number, signal)
    if ('reason' in row) return row
    return row.value.head === head ? row : { reason: 'stale' as const }
  }

  async function comment(origin: AzureOrigin, request: Comment, signal: AbortSignal): Promise<Done<null>> {
    const { number, head, reply, body, account } = request
    const [row, threads] = await Promise.all([
      current(origin, number, head, signal),
      azure.pullRequestThreads(origin, origin.repository, number, signal)
    ])
    if ('reason' in row) return row
    if ('reason' in threads) return refused(threads.reason)
    const answered = threads.value.find(({ id }) => id === reply)
    if (reply !== null && !answered) return { reason: 'missing' }
    const problem = await accountProblem(azure, origin, account, signal)
    if (problem) return problem
    if (delivered(threads.value, request)) return { value: null }
    const at = { connection: origin, repository: origin.repository, number }
    return written(
      () =>
        answered
          ? writes.reply(at, { thread: answered.id, parent: answered.root }, body, signal)
          : writes.comment(at, body, signal),
      ({ author, text }) => author === account && sameText(text, body)
    )
  }

  async function describe(origin: AzureOrigin, request: Description, signal: AbortSignal): Promise<Done<null>> {
    const { op, local, previous, number, head } = request
    const read = await current(origin, number, head, signal)
    if ('reason' in read) return read
    const row = read.value
    const there = op === 'push' && sameText(row.description, local)
    // `previous` ist der gezeigte Text, und der ging durch `cleaned`.
    if (!there && cleaned(row.description) !== previous) return { reason: 'conflict' }
    const problem = await accountProblem(azure, origin, request.account, signal)
    if (problem) return problem
    if (there || op === 'pull') return { value: null }
    const at = { connection: origin, repository: origin.repository, number }
    return written(
      () => writes.describe(at, local, signal),
      (description) => sameText(description, local)
    )
  }

  return {
    async interact(origin: AzureOrigin, request: PrInteraction, signal: AbortSignal): Promise<Done<null>> {
      const reason = refusalOf(origin, request)
      if (reason) return { reason }
      return request.op === 'comment' ? comment(origin, request, signal) : describe(origin, request, signal)
    },

    /** Nur ein offener PR dieses Repositorys zwischen genau diesen Branches und Commits, nicht aus einem Fork. */
    async pair(
      origin: AzureOrigin,
      request: PrPairing,
      names: { branch: string; base: string },
      signal: AbortSignal
    ): Promise<Done<PullRequest>> {
      if (!sameOrigin(origin, request)) return { reason: 'forbidden' }
      const row = await current(origin, request.number, request.head, signal)
      if ('reason' in row) return row
      const { status, fork, source, target } = row.value
      if (status !== 'active' || fork) return { reason: 'forbidden' }
      if (branchOf(source) !== names.branch || branchOf(target) !== names.base) return { reason: 'stale' }
      const base = await baseOf(azure, origin, row.value, signal)
      if ('reason' in base) return base
      return base.value === request.base
        ? { value: shownPullRequest(row.value, origin, undefined) }
        : { reason: 'stale' }
    }
  }
}
