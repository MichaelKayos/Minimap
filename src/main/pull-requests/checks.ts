import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import type { PrCheck } from '../../shared/pr-checks'
import type { PullRequest } from '../../shared/pull-requests'
import type { Ticket } from '../../shared/workflow/model'
import type { WorkflowRun } from '../../shared/workflows/journal'
import { readTicket } from '../../shared/workflow/markdown'
import { repetitions, type Repetition } from '../../shared/workflow/repeat-check'
import { createWorkflowRuns } from '../workflows'
import type { PrParts } from './index'
import { checkouts } from './files'

type Sources = Pick<PrParts, 'git' | 'workflows' | 'files'>
type TicketSources = Pick<PrParts, 'git' | 'files'>

function unavailable(path: string): PrCheck {
  return { path, label: '', workflow: '', required: true, state: 'unavailable' }
}

/** Das Journal des Fensters enthält auch Prüfungen seiner Arbeitskopien. */
function journal(parts: Sources, root: AbsolutePath, checkout: AbsolutePath) {
  const runs: WorkflowRun[] = []
  for (const environment of new Set([root, checkout])) {
    const listed = createWorkflowRuns(parts.workflows, environment).list()
    if ('reason' in listed) return
    runs.push(...listed.runs)
  }
  return runs
    .reverse()
    .sort((a, b) => (b.checkpoints[0]?.at ?? 0) - (a.checkpoints[0]?.at ?? 0))
    .map((run) => ({ run }))
}

function outcome(head: string, latest: Repetition | undefined, old: boolean): PrCheck['state'] {
  if (!latest) return old ? 'stale' : 'missing'
  return latest.input.head === head ? latest.outcome : 'stale'
}

function evaluate(ticket: Ticket, history: ReturnType<typeof journal>, head: string): PrCheck[] {
  const results = repetitions(ticket, history ?? [])
  const prior = new Set(
    history?.filter(({ run }) => run.review?.path === ticket.path).map(({ run }) => run.review?.index)
  )
  return ticket.criteria.flatMap<PrCheck>(({ label, plan }, index) => {
    if (plan?.reference.kind !== 'workflow') return []
    const { id, version } = plan.reference
    const latest = results.get(index)
    return [
      {
        path: ticket.path,
        label,
        workflow: id + '@' + version,
        required: plan.kind === 'critical',
        state: history ? outcome(head, latest, prior.has(index)) : 'unavailable',
        ...(latest ? { runId: latest.runId } : {})
      }
    ]
  })
}

async function readCriterionSource(parts: TicketSources, anchor: AbsolutePath, path: string) {
  const entry = path.length <= 4096 ? childEntry(ROOT_ENTRY, ...path.split('/')) : undefined
  if (!entry || !path.endsWith('.md') || !path.includes('/issues/')) return
  const read = await parts.files.readText(anchor, entry, { maxBytes: 1024 * 1024 })
  return 'text' in read ? readTicket(entry, read.text, read.version) : undefined
}

/** Bei einem fehlenden lokalen Quellbranch nie die Ticketfassung aus dem Hauptordner übernehmen. */
async function trustedCheckout(parts: TicketSources, root: AbsolutePath, pr: PullRequest) {
  const branches = await checkouts(root, parts.git)
  const checkout = pr.branch ? branches.get(pr.branch) : undefined
  if (pr.worktree && checkout !== pr.worktree) return
  return pr.local ? checkout : (checkout ?? root)
}

/** Die Tickets eines PRs aus demselben Ordner wie ihre Prüfungen; `ticket` fehlt, wenn es sich dort nicht lesen lässt. */
export async function prTickets(parts: TicketSources, root: AbsolutePath, pr: PullRequest, paths: readonly string[]) {
  const anchor = paths.length ? await trustedCheckout(parts, root, pr) : undefined
  return Promise.all(
    paths.map(async (path) => ({ path, ticket: anchor && (await readCriterionSource(parts, anchor, path)) }))
  )
}

export async function prChecks(parts: Sources, root: AbsolutePath, pr: PullRequest, head: string): Promise<PrCheck[]> {
  if (!pr.tickets.length) return []
  const anchor = await trustedCheckout(parts, root, pr)
  if (!anchor) return pr.tickets.map(unavailable)
  const history = journal(parts, root, anchor)
  const checks: PrCheck[] = []
  for (const path of new Set(pr.tickets)) {
    const ticket = await readCriterionSource(parts, anchor, path)
    if (!ticket) checks.push(unavailable(path))
    else checks.push(...evaluate(ticket, history, head))
  }
  return checks
}
