/**
 * Pull Requests des Repositorys aus `origin` (azure-devops/06): die Umsetzung von `pull-request-source`. Ein Aufruf geht
 * nur hinaus, wenn die Verbindung auf diesem Rechner bestätigt ist und `origin` zu ihrem Projekt gehört. Was sie beim
 * Dienst ändert, steht in `pull-request-interactions.ts`, `pull-request-publishing.ts` und `pull-request-merging.ts`.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { sameConnection, type AzureConnection } from '../../shared/azure-devops/connection'
import { azureOrigin, azureRepository, type AzureOrigin } from '../../shared/azure-devops/origin'
import type { ImplOf } from '../../shared/capabilities'
import { prDiscussionSchema, type PrDiscussion } from '../../shared/pr-remote'
import {
  PULL_REQUESTS_AT_ONCE,
  type AzureAnswer,
  type AzureDevOps,
  type AzurePerson,
  type AzurePullRequest,
  type AzurePullRequestStatus,
  type AzureThread,
  type ReadOriginUrl
} from '../ports/azure-devops'
import type { AzurePullRequestWrites } from '../ports/azure-pull-request-writes'
import type { Disposable } from '../ports/disposable'
import { cleaned, oneLine, plainName } from './outside-text'
import { readChecks } from './pull-request-checks'
import { createInteractions } from './pull-request-interactions'
import { merge } from './pull-request-merging'
import { publish } from './pull-request-publishing'
import {
  accountName,
  baseOf,
  belongs,
  loginOf,
  ownPullRequest,
  refused,
  shownPullRequest,
  type Answer
} from './pull-request-shape'

/** So viele abgeschlossene und verworfene PRs stehen in der Liste. */
const CLOSED_LIMIT = 200
/** Mehr offene PRs gelten als unlesbar, statt still zu fehlen. */
const OPEN_LIMIT = 2000

interface Parts {
  azure: AzureDevOps
  writes: AzurePullRequestWrites
  readOrigin: ReadOriginUrl
  confirmed: (root: AbsolutePath) => Promise<{ connection: AzureConnection } | undefined>
  /** Nur für Tests: wartet zwischen zwei Abrufen, ob ein Merge abgeschlossen ist. */
  pause?: (ms: number) => Promise<unknown>
  /** Nur für Tests: die Uhr dazu. */
  now?: () => number
}
const clock = () => performance.now()
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const closedLast = (one: AzurePullRequest, other: AzurePullRequest): number =>
  (Date.parse(other.closedAt ?? '') || 0) - (Date.parse(one.closedAt ?? '') || 0) || other.number - one.number

/**
 * Was Kommentieren und Übertragen bestätigen; ohne ermitteltes Konto oder Commit gibt es nichts zu bestätigen. Verletzt
 * eine fremde Angabe die Grenzen des Vertrags, fehlt nur das Schreiben, nicht der ganze PR.
 */
function discussionOf(
  { number, head, description }: AzurePullRequest,
  origin: AzureOrigin,
  me: AzurePerson | undefined,
  threads: readonly AzureThread[]
): PrDiscussion | undefined {
  if (!me || !head) return
  const login = accountName(me)
  const discussion: PrDiscussion = {
    repository: azureRepository(origin),
    number,
    head,
    login,
    account: me.id,
    description: cleaned(description),
    threads: threads.flatMap(({ id, comments: [first] }) => {
      if (!first) return []
      const text = [...oneLine(first.text)].slice(0, 120).join('')
      return [{ id, title: `#${id} · ${plainName(first.author.name) || '–'} · ${text}` }]
    })
  }
  return v.is(prDiscussionSchema, discussion) ? discussion : undefined
}

export function createAzurePullRequests(parts: Parts) {
  const { azure, writes, readOrigin, confirmed, pause = sleep, now = clock } = parts
  const interactions = createInteractions(azure, writes)
  const running = new Map<string, AbortController>()

  /** Verbindung und Repository, oder warum kein Aufruf hinausgeht. */
  async function originOf(environment: AbsolutePath): Promise<Answer<AzureOrigin>> {
    const connection = (await confirmed(environment))?.connection
    if (!connection) return { reason: 'not-connected' }
    const origin = azureOrigin(await readOrigin(environment))
    if (!origin || !sameConnection(origin, connection)) return { reason: 'other-project' }
    return { value: { ...connection, repository: origin.repository } }
  }

  /** Ein Aufruf, den `cancel` und `dispose` beenden; seine Antwort gilt, auch wenn der Abbruch dazwischen kam. */
  async function started<T>(
    environment: AbsolutePath,
    call: string,
    work: (origin: AzureOrigin, signal: AbortSignal) => Promise<T>
  ): Promise<T | Extract<Answer<never>, { reason: unknown }>> {
    const controller = new AbortController()
    running.set(call, controller)
    try {
      const origin = await originOf(environment)
      if ('reason' in origin) return origin
      return await work(origin.value, controller.signal)
    } finally {
      running.delete(call)
    }
  }

  /** Beim Lesen zählt nach einem Abbruch keine Antwort mehr. */
  const reading = <T>(
    environment: AbsolutePath,
    call: string,
    work: (origin: AzureOrigin, signal: AbortSignal) => Promise<Answer<T>>
  ): Promise<Answer<T>> =>
    started(environment, call, async (origin, signal): Promise<Answer<T>> => {
      const answer = await work(origin, signal)
      return signal.aborted ? { reason: 'cancelled' } : answer
    })

  /** Was außerhalb des schreibenden Aufrufs wirft, hat nichts geschrieben; der fängt seine Fehler selbst. */
  async function writing<T>(
    environment: AbsolutePath,
    call: string,
    work: (origin: AzureOrigin, signal: AbortSignal) => Promise<T>
  ) {
    try {
      return await started(environment, call, work)
    } catch {
      return { reason: 'unavailable' as const }
    }
  }

  /** Höchstens `limit`; ob es mehr gibt, zeigt die volle Zahl. */
  async function pages(
    origin: AzureOrigin,
    status: AzurePullRequestStatus,
    limit: number,
    signal: AbortSignal
  ): Promise<AzureAnswer<AzurePullRequest[]>> {
    const rows: AzurePullRequest[] = []
    while (rows.length < limit) {
      const page = await azure.pullRequests(origin, origin.repository, { status, skip: rows.length }, signal)
      if ('reason' in page) return page
      rows.push(...page.value)
      if (page.value.length < PULL_REQUESTS_AT_ONCE) break
    }
    return { value: rows }
  }

  async function missing(origin: AzureOrigin, numbers: readonly number[], signal: AbortSignal) {
    const rows = await Promise.all(numbers.map((number) => azure.pullRequest(origin, number, signal)))
    // Gelöscht oder ohne Zugriff fehlt der PR; jeder andere Grund ließe ihn still auf dem alten Stand stehen.
    const failed = rows.flatMap((row) => ('reason' in row ? [row.reason] : [])).find((r) => r !== 'not-found-or-denied')
    return failed ? refused(failed) : { value: rows.flatMap((row) => ('value' in row ? [row.value] : [])) }
  }

  async function list(origin: AzureOrigin, numbers: readonly number[], signal: AbortSignal) {
    const [open, completed, abandoned, account] = await Promise.all([
      pages(origin, 'active', OPEN_LIMIT, signal),
      pages(origin, 'completed', CLOSED_LIMIT, signal),
      pages(origin, 'abandoned', CLOSED_LIMIT, signal),
      azure.account(origin, signal)
    ])
    if ('reason' in open) return refused(open.reason)
    if ('reason' in completed) return refused(completed.reason)
    if ('reason' in abandoned) return refused(abandoned.reason)
    if (open.value.length >= OPEN_LIMIT) return { reason: 'unavailable' as const }
    const me = 'value' in account ? account.value : undefined
    const closed = [...completed.value, ...abandoned.value].sort(closedLast).slice(0, CLOSED_LIMIT)
    const rows = new Map([...open.value, ...closed].map((row) => [row.number, row]))
    const absent = numbers.filter((number) => !rows.has(number))
    const linked = await missing(origin, absent, signal)
    if ('reason' in linked) return linked
    for (const row of linked.value) rows.set(row.number, row)
    const items = [...rows.values()].filter((row) => belongs(row, origin))
    return { value: { items: items.map((row) => shownPullRequest(row, origin, me)), login: loginOf(me) } }
  }

  async function inspect(origin: AzureOrigin, number: number, signal: AbortSignal) {
    const [row, threads, account] = await Promise.all([
      ownPullRequest(azure, origin, number, signal),
      azure.pullRequestThreads(origin, origin.repository, number, signal),
      azure.account(origin, signal)
    ])
    if ('reason' in row) return row
    // Nach dem PR gelesen: So sind die Checks nie älter als der Stand, zu dem sie gehören.
    const [base, checks] = await Promise.all([
      baseOf(azure, origin, row.value, signal),
      readChecks(azure, origin, row.value, signal)
    ])
    if ('reason' in base) return base
    if ('reason' in threads) return refused(threads.reason)
    const me = 'value' in account ? account.value : undefined
    const messages = threads.value.flatMap((thread) =>
      thread.comments.map(({ author, text }) => ({
        author: plainName(author.name) || '–',
        body: cleaned(text),
        ...(thread.place && { place: oneLine(thread.place) })
      }))
    )
    const pr = shownPullRequest(row.value, origin, me, threads.value)
    const discussion = discussionOf(row.value, origin, me, threads.value)
    return {
      value: { pr, base: base.value, messages, login: loginOf(me), checks, ...(discussion && { discussion }) }
    }
  }

  return {
    list: ({ environment, call, numbers }) =>
      reading(environment, call, (origin, signal) => list(origin, numbers, signal)),
    inspect: ({ environment, call, number }) =>
      reading(environment, call, (origin, signal) => inspect(origin, number, signal)),
    pair: ({ environment, call, request, branch, base }) =>
      writing(environment, call, (origin, signal) => interactions.pair(origin, request, { branch, base }, signal)),
    interact: ({ environment, call, request }) =>
      writing(environment, call, (origin, signal) => interactions.interact(origin, request, signal)),
    account: ({ environment, call }) =>
      reading(environment, call, async (origin, signal) => {
        const me = await azure.account(origin, signal)
        return 'reason' in me ? refused(me.reason) : { value: { login: accountName(me.value), account: me.value.id } }
      }),
    publish: ({ environment, call, request }) =>
      writing(environment, call, (origin, signal) => publish({ azure, writes }, origin, request, signal)),
    merge: ({ environment, call, request }) =>
      writing(environment, call, (origin, signal) => merge({ azure, writes, pause, now }, origin, request, signal)),
    async cancel({ call }) {
      running.get(call)?.abort()
      return { value: undefined }
    },
    dispose() {
      for (const controller of running.values()) controller.abort()
    }
  } satisfies ImplOf<'pull-request-source', 'main'> & Disposable
}
