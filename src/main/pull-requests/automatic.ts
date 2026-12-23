import type { PullRequest } from '../../shared/pull-requests'
import type { AbsolutePath } from '../../shared/brands'
import { relativePath } from '../../shared/workflow/paths'
import type { PrRefusal } from '../../shared/autopilot/pull-request'
import type { PrParts, createPullRequests } from './index'
import { loadState } from './state'
import type { IncrementPlan, IncrementReader } from '../ports/increment-plan'

type Service = Pick<ReturnType<typeof createPullRequests>, 'list' | 'change'>

function refuse(reason: PrRefusal['reason']): PrRefusal {
  return { reason }
}
function assigned(pr: PullRequest): pr is PullRequest & { contextId: string; branch: string; worktree: string } {
  return !!pr.contextId && !!pr.branch && !!pr.worktree
}

function available(pr?: PullRequest): pr is PullRequest {
  return !!pr?.local && !pr.closed && !pr.merged && !pr.blockers.length
}
async function validateCheckout(parts: PrParts, root: AbsolutePath, branch: string, worktree: string) {
  const folders = await parts.git.nativeFolders.list(root)
  if ('reason' in folders) return refuse('unavailable')
  const source = folders.value.find((item) => item.path === worktree)?.path
  if (!source) return refuse('wrongBranch')
  const checkout = await parts.git.checkout.status(source)
  if ('reason' in checkout) return refuse('unavailable')
  if (checkout.value.conflicts || checkout.value.operation) return refuse('busy')
  return checkedHead(parts, source, branch)
}
async function checkedHead(parts: PrParts, source: AbsolutePath, branch: string) {
  const [current, head] = await Promise.all([parts.git.workflow.currentBranch(source), parts.git.workflow.head(source)])
  if ('reason' in current || 'reason' in head) return refuse('unavailable')
  if (current.value.trim() !== branch || !/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(head.value.trim()))
    return refuse('wrongBranch')
  return { source, head: head.value.trim() }
}

async function active(parts: PrParts, root: AbsolutePath, contextId: string) {
  const context = await parts.workContexts.as({ kind: 'user' }).read(root, contextId)
  return 'value' in context && (context.value.state ?? 'active') === 'active'
}

export async function prTarget(parts: PrParts, prs: Service, root: AbsolutePath, pr: PullRequest | undefined) {
  const id = pr?.id ?? ''
  if (!available(pr)) return refuse('blocked')
  if (!assigned(pr)) return refuse('wrongBranch')
  const { contextId, branch, worktree } = pr
  if (!(await active(parts, root, contextId))) return refuse('inactive')
  const checked = await validateCheckout(parts, root, branch, worktree)
  if ('reason' in checked) return checked
  const { head, source } = checked
  return {
    binding: { id, contextId, branch, head },
    paths: pr.tickets,
    async link(session: string) {
      const latest = await prs.list(root)
      if ('reason' in latest) return false
      const currentPr = latest.value.items.find((p) => p.id === id)
      if (!currentPr || currentPr.contextId !== contextId || currentPr.branch !== branch) return false
      const linked = await prs.change(root, latest.value.revision, { kind: 'link-session', id, session })
      return 'value' in linked && !!linked.value.items.find((p) => p.id === id)?.sessions?.includes(session)
    },
    async verify(path: string, hash: string) {
      const entry = relativePath(path)
      if (!entry) return false
      const read = await parts.files.readText(source, entry)
      return 'version' in read && read.version === hash
    }
  }
}

async function addVerified(
  plan: IncrementPlan,
  target: Exclude<Awaited<ReturnType<typeof prTarget>>, PrRefusal>,
  tickets: ReadonlyMap<string, string>,
  paths: string[]
) {
  for (const path of paths) {
    const hash = tickets.get(path)
    if (hash && !plan.ready.has(path) && (await target.verify(path, hash))) plan.ready.set(path, target)
  }
}

async function prepare(
  parts: PrParts,
  prs: Service,
  root: AbsolutePath,
  tickets: ReadonlyMap<string, string>,
  items: PullRequest[],
  managed: Set<string>
) {
  const plan: IncrementPlan = { managed, ready: new Map() }
  for (const pr of items) {
    if (!pr.scheduledTickets) continue
    for (const path of pr.tickets) plan.managed.add(path)
    if (!pr.scheduledTickets.length) continue
    const target = await prTarget(parts, prs, root, pr)
    if ('reason' in target) continue
    await addVerified(plan, target, tickets, pr.scheduledTickets)
  }
  return plan
}

/** Nur ein lokal freigegebener PR reserviert Tickets. Die Reihenfolge liefert derselbe Bestand wie die Übersicht. */
type Limit = (profile: PrParts['prProfile'], project: string, id: string, context: string | null) => number
export function incrementReader(parts: PrParts, prs: Service, limit: Limit): IncrementReader {
  return async (root, tickets) => {
    const project = await parts.workContexts.projectId(root)
    if (!('value' in project)) return
    const state = loadState(parts.prProfile, project.value)
    if (!state) return
    if (!Object.keys(state.selections).length) return { managed: new Set(), ready: new Map() }
    const result = await prs.list(root)
    if ('reason' in result) return
    const managed = new Set(Object.values(state.selections).flatMap((s) => s.managed ?? s.paths))
    const plan = await prepare(
      parts,
      prs,
      root,
      new Map(tickets.map((t) => [t.path, t.hash])),
      result.value.items,
      managed
    )
    plan.limits = new Map()
    for (const { binding } of plan.ready.values()) {
      if (!plan.limits.has(binding.id))
        plan.limits.set(binding.id, limit(parts.prProfile, project.value, binding.id, binding.contextId))
    }
    return plan
  }
}
