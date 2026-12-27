/**
 * Veröffentlichen bei Azure DevOps (azure-devops/11, ADR 0058): ein Entwurf aus dem gepushten Branch. Vor dem Anlegen
 * sucht es einen offenen PR zu denselben Branches. Übernommen wird nur der eigene Entwurf beim bestätigten Commit mit
 * dem bestätigten Titel und der bestätigten Beschreibung, also was ein früherer Versuch ohne Antwort angelegt haben kann;
 * jeder andere ist ein `conflict` und lässt sich nur ausdrücklich koppeln.
 */
import type { AzureOrigin } from '../../shared/azure-devops/origin'
import type { PrPublishing } from '../../shared/pr-remote'
import type { PullRequest } from '../../shared/pull-requests'
import { PULL_REQUESTS_AT_ONCE, type AzureDevOps, type AzurePullRequest } from '../ports/azure-devops'
import { DESCRIPTION_LIMIT, TITLE_LIMIT, type AzurePullRequestWrites } from '../ports/azure-pull-request-writes'
import {
  accountProblem,
  belongs,
  branchOf,
  refused,
  sameOrigin,
  sent,
  shownPullRequest,
  writeProblem,
  type Answer,
  type Written
} from './pull-request-shape'

function refusalOf(origin: AzureOrigin, { title, description, ...request }: PrPublishing) {
  if (!sameOrigin(origin, request) || !request.account) return 'forbidden' as const
  if (!title.trim()) return 'invalid' as const
  if (title.length > TITLE_LIMIT) return 'title-too-long' as const
  return description.length > DESCRIPTION_LIMIT ? ('too-long' as const) : undefined
}

/** Zwischen genau diesen Branches des Repositorys, nicht aus einem Fork. */
const between = (row: AzurePullRequest, origin: AzureOrigin, { branch, target }: PrPublishing): boolean =>
  row.status === 'active' &&
  !row.fork &&
  belongs(row, origin) &&
  branchOf(row.source) === branch &&
  branchOf(row.target) === target

/** Nennt der Dienst noch keinen Commit, gilt die Spitze des Branches; die ist gerade geprüft. */
const ownDraft = (row: AzurePullRequest, { account, head }: PrPublishing): boolean =>
  row.draft && row.author.id === account && (row.head ?? head) === head

/** `undefined`, wenn beide Branches beim Dienst auf den bestätigten Commits stehen. */
async function tipProblem(
  azure: AzureDevOps,
  origin: AzureOrigin,
  { branch, head, target, base }: PrPublishing,
  signal: AbortSignal
) {
  const problem = async (name: string, expected: string) => {
    const tip = await azure.branchTip(origin, origin.repository, name, signal)
    if ('reason' in tip) return refused(tip.reason)
    return tip.value === expected ? undefined : { reason: 'stale' as const }
  }
  const [source, into] = await Promise.all([problem(branch, head), problem(target, base)])
  return source ?? into
}

export async function publish(
  { azure, writes }: { azure: AzureDevOps; writes: Pick<AzurePullRequestWrites, 'create'> },
  origin: AzureOrigin,
  request: PrPublishing,
  signal: AbortSignal
): Promise<Written<PullRequest>> {
  const { head, branch, target, title, description, account } = request
  const { repository } = origin
  const shown = (row: AzurePullRequest) => ({
    value: shownPullRequest({ ...row, head }, origin, { id: account, name: '' })
  })

  async function open(): Promise<Answer<AzurePullRequest[]>> {
    const page = { status: 'active', skip: 0, between: { source: branch, target } } as const
    const rows = await azure.pullRequests(origin, repository, page, signal)
    if ('reason' in rows) return refused(rows.reason)
    if (rows.value.length >= PULL_REQUESTS_AT_ONCE) return { reason: 'unavailable' }
    return { value: rows.value.filter((row) => between(row, origin, request)) }
  }
  /** Der Dienst gibt Titel und Beschreibung unverändert zurück; die Liste kürzt die Beschreibung, darum ein eigener Abruf. */
  async function adopted([row, ...more]: readonly AzurePullRequest[]): Promise<Written<PullRequest>> {
    if (!row || more.length > 0 || !ownDraft(row, request)) return { reason: 'conflict' }
    const whole = await azure.pullRequest(origin, row.number, signal)
    if ('reason' in whole) return refused(whole.reason)
    const { value } = whole
    const same = value.title === title && value.description === description
    return same && between(value, origin, request) && ownDraft(value, request) ? shown(value) : { reason: 'conflict' }
  }

  const reason = refusalOf(origin, request)
  if (reason) return { reason }
  const moved = await tipProblem(azure, origin, request, signal)
  if (moved) return moved
  const before = await open()
  if ('reason' in before) return before
  const problem = await accountProblem(azure, origin, account, signal)
  if (problem) return problem
  if (before.value.length > 0) return adopted(before.value)
  const made = await sent(() =>
    writes.create({ connection: origin, repository }, { source: branch, target, title, description }, signal)
  )
  if ('value' in made)
    return between(made.value, origin, request) && ownDraft(made.value, request)
      ? shown(made.value)
      : { reason: 'maybe-written' }
  if (made.reason === 'exists') {
    const now = await open()
    return 'reason' in now ? now : adopted(now.value)
  }
  return writeProblem(made.reason)
}
