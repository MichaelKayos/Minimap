/**
 * Die Plattform, die eine Erweiterung über `pull-request-source` anbindet (ADR 0058, azure-devops/06), in der Form des
 * Ports `PullRequestPlatform`. Der Anbieter wird bei jedem Aufruf neu gefragt: Ist seine Erweiterung aus, gilt
 * `switched-off`, und es geht nichts hinaus. Veröffentlichen und Merge (azure-devops/11) gehen nur mit der Kennung des
 * bestätigten Kontos hinaus; der Anbieter vergleicht sie direkt vor dem Schreiben.
 */
import { randomUUID } from 'node:crypto'
import { azureOrigin, azureRepository } from '../../shared/azure-devops/origin'
import { writesRemote } from '../../shared/pr-remote'
import { allPassed } from '../../shared/pr-checks'
import { sameRepository } from '../../shared/pr-platform'
import type { AbsolutePath } from '../../shared/brands'
import type { ImplOf } from '../../shared/capabilities'
import { onlyLocal, type PrInspection, type PrReason, type PullRequest } from '../../shared/pull-requests'
import type { PrSourceDetails } from '../../shared/capabilities/pull-request-source'
import type { PullRequestPlatform } from '../ports/pull-request-platform'
import { DESCRIPTION_LIMIT, TITLE_LIMIT } from '../ports/azure-pull-request-writes'
import type { PrReply, PrWrite } from '../ports/pull-request-git'

type Source = ImplOf<'pull-request-source', 'main'>

function ciOf({ items, complete }: PrSourceDetails['checks']) {
  if (items.some(({ state }) => state === 'failed')) return 'failed'
  if (!complete || items.length === 0 || items.some(({ state }) => state === 'unknown')) return 'unknown'
  return allPassed(items) ? 'passed' : 'pending'
}

/** Was die Plattform nennt. Diff und Commits kennt nur Git. */
function inspectionOf(
  { pr, base, messages, login, checks, discussion }: PrSourceDetails,
  repository: string
): Omit<PrInspection, 'diff' | 'diffMissing' | 'commits' | 'dirty'> {
  return {
    head: pr.platform?.head ?? '',
    base,
    repository,
    description: pr.description,
    comments: messages.map(({ author, body }) => author + ' · ' + body),
    messages,
    ...(login !== null && { login }),
    // Die Rückfrage nennt das Konto, das direkt vor dem Schreiben wieder gelesen wird. Der Git-Adapter vergleicht das
    // Repository mit der Schreibweise in `origin`, nicht mit der in der Verbindung.
    ...(discussion && { login: discussion.login, discussion: { ...discussion, repository } }),
    ...(discussion?.account !== undefined && { account: discussion.account }),
    checks: checks.items,
    ...(pr.platform?.signals && { signals: { ...pr.platform.signals, ci: ciOf(checks) } }),
    ...(checks.complete && { checksPassed: allPassed(checks.items) })
  }
}

/** Was die Rückfrage bestätigt hat; ohne Branches oder Kennung des Kontos gibt es nichts zu bestätigen. */
function confirmedBy({ branch, base: target }: PullRequest, { head, base, account }: PrWrite, repository: string) {
  return branch && target && account ? { repository, head, base, branch, target, account } : undefined
}

export function sourcePlatform(source: () => Source | undefined, environment: AbsolutePath): PullRequestPlatform {
  /** Ein Aufruf, den `signal` beim Anbieter beendet. */
  async function called<T>(
    signal: AbortSignal | undefined,
    run: (provider: Source, call: string) => Promise<PrReply<T>>
  ): Promise<PrReply<T>> {
    const provider = source()
    if (!provider) return { reason: 'switched-off' }
    if (signal?.aborted) return { reason: 'cancelled' }
    const call = randomUUID()
    const cancel = () => void provider.cancel({ call })
    signal?.addEventListener('abort', cancel, { once: true })
    try {
      return await run(provider, call)
    } finally {
      signal?.removeEventListener('abort', cancel)
    }
  }
  /** Wirft der Anbieter, statt einen Grund zu nennen, kann schon etwas geschrieben sein. */
  async function written<T>(
    run: (provider: Source, call: string) => Promise<PrReply<T>>,
    thrown: PrReason = 'maybe-written'
  ): Promise<PrReply<T>> {
    try {
      return await called(undefined, run)
    } catch {
      return { reason: thrown }
    }
  }
  return {
    kind: 'azure-devops',
    repositoryOf(url) {
      const origin = azureOrigin(url)
      return origin && azureRepository(origin)
    },
    descriptionLimit: DESCRIPTION_LIMIT,
    titleLimit: TITLE_LIMIT,
    account: (signal) => called(signal, (provider, call) => provider.account({ environment, call })),
    list: (_repository, signal, numbers = []) =>
      called(signal, (provider, call) => provider.list({ environment, call, numbers: [...numbers] })),
    async inspect(repository, pr, local, signal) {
      if (!pr.platform) return { reason: 'invalid' }
      // Seit dem letzten Abgleich zeigt `origin` woanders hin; dort kann dieselbe Nummer ein anderer PR sein.
      if (!sameRepository(pr.platform, { repository })) return { reason: 'stale' }
      const { number } = pr.platform
      const read = await called(signal, (provider, call) => provider.inspect({ environment, call, number }))
      if ('reason' in read) return onlyLocal(read.reason, local)
      const online = inspectionOf(read.value, repository)
      if (!local) return { value: { ...online, diff: '', diffMissing: true, commits: [], dirty: false } }
      if (local.head !== online.head || local.base !== online.base) return onlyLocal('differs', local)
      return { value: { ...local, ...online } }
    },
    async publish(repository, pr, action) {
      if (pr.platform || !pr.branch || !pr.base) return { reason: 'invalid' }
      const confirmed = confirmedBy(pr, action, repository)
      if (!confirmed) return { reason: 'forbidden' }
      const { title, description } = pr
      const request = { ...confirmed, title, description }
      const made = await written((provider, call) => provider.publish({ environment, call, request }))
      if ('reason' in made) return made
      const { platform } = made.value
      return platform ? { value: { ...pr, platform: { ...platform, repository } } } : { reason: 'maybe-written' }
    },
    async merge(repository, pr, action) {
      if (!pr.platform || !sameRepository(pr.platform, { repository })) return { reason: 'stale' }
      const confirmed = confirmedBy(pr, action, repository)
      if (!confirmed) return { reason: 'forbidden' }
      const request = { ...confirmed, number: pr.platform.number, strategy: action.strategy ?? 'squash' }
      const done = await written((provider, call) => provider.merge({ environment, call, request }))
      return 'reason' in done ? done : { value: { ...pr, merged: true, closed: true } }
    },
    async pair(pr, request) {
      const { branch, base } = pr
      if (!branch || !base) return { reason: 'invalid' }
      const found = await called(undefined, (provider, call) =>
        provider.pair({ environment, call, request, branch, base })
      )
      return 'reason' in found ? found : { value: { ...pr, platform: found.value.platform, approval: null } }
    },
    async interact(pr, request) {
      if (request.op !== 'comment' && (!pr.local || pr.description !== request.local)) return { reason: 'stale' }
      const done = await written(
        (provider, call) => provider.interact({ environment, call, request }),
        writesRemote(request) ? 'maybe-written' : 'unavailable'
      )
      if ('reason' in done) return done
      return { value: request.op === 'pull' ? { ...pr, description: request.previous, approval: null } : pr }
    }
  }
}
