import { copyTickets } from './package-tickets'
import { localChange } from './notes'
import type { AbsolutePath } from '../../shared/brands'
import type { PrRemote } from '../../shared/pr-remote'
import { changeDependencies } from './dependencies'
import { prChecks } from './checks'
import { passed } from '../../shared/pr-checks'
import { isSafeRefName } from '../../shared/git/ref-name'
import type {
  PrAction,
  PrCreate,
  PrInspection,
  PrReason,
  PrResult,
  PrSnapshot,
  PullRequest
} from '../../shared/pull-requests'
import type { PullRequestProfile } from '../ports/pull-request-profile'
import type { WorkflowProfile } from '../ports/workflow-profile'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Git } from '../ports/git'
import type { CheckoutLease } from '../ports/native-folders'
import type { PersonalGit } from '../ports/personal-git'
import type { PullRequestGit, PrWrite } from '../ports/pull-request-git'
import type { WorkContexts } from '../work-contexts'
import { checkouts, persist, scan, type Catalog } from './files'
import { newRecord } from './records'
import {
  pruneSelection,
  joinIdentity,
  combine,
  loadState,
  remember,
  reorder,
  saveState,
  snapshot,
  type ProjectState
} from './state'

export { ensurePersonal } from './personal'
export { incrementReader, prTarget } from './automatic'
export interface PrParts {
  packageTickets?: (root: AbsolutePath, target: AbsolutePath, id: string) => Promise<Map<string, string> | undefined>
  git: Git
  files: EnvironmentFiles
  prProfile: PullRequestProfile
  workflows: WorkflowProfile
  workContexts: Pick<WorkContexts, 'projectId' | 'as' | 'assign' | 'assignments'>
  ports: { pullRequestGit: PullRequestGit; prPersonalGit?: PersonalGit | undefined }
}
interface Workspace {
  root: AbsolutePath
  project: string
  catalog: Catalog
  state: ProjectState
  view: PrSnapshot
}

function setSelection(state: ProjectState, p: PullRequest, paths: string[]): PrReason | undefined {
  if (!p.local || !open(p) || !p.branch || !p.contextId) return 'unsupported'
  if (paths.some((path) => !p.tickets.includes(path))) return 'invalid'
  state.selections[p.id] = {
    contextId: p.contextId,
    branch: p.branch,
    paths: [...new Set(paths)],
    managed: [...p.tickets]
  }
}
function open(p: PullRequest) {
  return !p.merged && !p.closed
}
function hasBlockers(p: PullRequest) {
  return !open(p) || p.notes.some((note) => !note.resolved) || p.blockers.length > 0
}
function reviewed(p: PullRequest, action: PrWrite) {
  return p.approval === action.head + ':' + action.base && !p.notes.some((note) => !note.resolved)
}
function priority(w: Workspace, ids: string[]): PrReason | undefined {
  const order = reorder(
    w.view.items.filter(open).map((p) => p.id),
    ids
  )
  if (!order) return 'invalid'
  w.state.order = order
}

function editable(p: PullRequest, action: PrAction) {
  if (action.kind === 'edit') {
    p.title = action.title
    p.description = action.description
    p.tickets = action.tickets
  } else if (action.kind === 'stage') p.stage = action.stage
  else if (action.kind === 'assign') {
    p.assignments = [...(p.assignments ?? []), { from: p.contextId, to: action.contextId, at: Date.now() }]
    p.contextId = action.contextId
  } else return false
  p.approval = null
  return true
}

async function guarded<T>(work: () => Promise<PrResult<T>>): Promise<PrResult<T>> {
  try {
    return await work()
  } catch {
    return { reason: 'unavailable' }
  }
}

export function createPullRequests(parts: PrParts) {
  const { files, git, workContexts, prProfile } = parts
  const busy = new Set<string>()
  const remote = parts.ports.pullRequestGit

  async function read(root: AbsolutePath, project: string): Promise<PrResult<Workspace>> {
    const state = loadState(prProfile, project)
    if (!state) return { reason: 'unavailable' }
    const catalog = await scan(files, root, git)
    const records = [...catalog.records.values()].sort((a, b) => a.item.id.localeCompare(b.item.id))
    const fingerprint = JSON.stringify([
      project,
      state.revision,
      records.map((r) => [r.item.id, r.version, r.item.worktree])
    ])
    const revision = Number.parseInt(files.hash.sha256OfText(fingerprint).slice(0, 12), 16)
    const items = combine(
      state,
      records.map((r) => r.item)
    )
    const view = snapshot(state, items, catalog.invalid, revision)
    for (const item of items) if (catalog.conflicts.has(item.id)) delete item.scheduledTickets
    return { value: { root, project, state, catalog, view } }
  }

  async function using<T>(
    root: AbsolutePath,
    write: boolean,
    work: (w: Workspace) => Promise<PrResult<T>>
  ): Promise<PrResult<T>> {
    return guarded<T>(async () => {
      const bound = await workContexts.projectId(root)
      if (!('value' in bound)) return { reason: 'unavailable' }
      const project = bound.value
      if (busy.has(project)) return { reason: 'busy' }
      if (write) busy.add(project)
      try {
        const w = await read(root, project)
        return 'reason' in w ? w : await work(w.value)
      } finally {
        if (write) busy.delete(project)
      }
    })
  }

  async function execute(w: Workspace, p: PullRequest, action: PrWrite): Promise<PrResult<PullRequest>> {
    if (!open(p)) return { reason: 'blocked' }
    if (action.kind === 'merge') {
      if (p.blockers.length) return { reason: 'blocked' }
      if (!reviewed(p, action)) return { reason: 'unapproved' }
    }
    return withWriters(w, p, action)
  }
  async function withWriters(w: Workspace, p: PullRequest, action: PrWrite): Promise<PrResult<PullRequest>> {
    const leases: CheckoutLease[] = []
    try {
      for (const branch of [p.branch, ...(action.kind === 'merge' ? [p.base] : [])]) {
        const path = branch ? w.catalog.branches.get(branch) : undefined
        if (!path) continue
        const lease = await git.nativeFolders.claimWriter(w.root, path, { kind: 'git' })
        if ('reason' in lease) return { reason: 'busy' }
        leases.push(lease.value)
      }
      if (action.kind === 'merge' && !passed(await prChecks(parts, w.root, p, action.head)))
        return { reason: 'blocked' }
      return await remote.run(w.root, p, action)
    } finally {
      for (const lease of leases) lease.dispose()
    }
  }

  async function approve(
    w: Workspace,
    p: PullRequest,
    action: Extract<PrAction, { kind: 'approve' }>
  ): Promise<PrReason | undefined> {
    if (hasBlockers(p)) return 'blocked'
    const checked = await remote.inspect(w.root, p)
    if ('reason' in checked) return checked.reason
    if (checked.value.head !== action.head || checked.value.base !== action.base) return 'stale'
    if (checked.value.dirty) return 'dirty'
    if (p.github && !checked.value.checksPassed) return 'blocked'
    if (!passed(await prChecks(parts, w.root, p, action.head))) return 'blocked'
    p.approvedAt = Date.now()
    p.approval = action.head + ':' + action.base
  }

  async function saveRecord(w: Workspace, p: PullRequest): Promise<PrReason | undefined> {
    const source = w.catalog.records.get(p.id)
    if (!source) {
      w.state.remote = w.state.remote.map((item) => (item.id === p.id ? p : item))
      return
    }
    const result = await persist(files, source.root, p, source)
    if ('reason' in result) return result.reason
  }

  function alreadyLinked(w: Workspace, id: string, request: Extract<PrRemote, { op: 'pair' }>) {
    return w.view.items.some(
      (row) =>
        row.local &&
        row.id !== id &&
        row.github?.number === request.number &&
        row.github.repository.toLowerCase() === request.repository.toLowerCase()
    )
  }
  async function interaction(w: Workspace, p: PullRequest, request: PrRemote): Promise<PrReason | undefined> {
    if (!remote.interact) return 'unsupported'
    if (request.op === 'pair' && alreadyLinked(w, p.id, request)) return 'conflict'
    const result = await remote.interact(w.root, p, request)
    if ('reason' in result) return result.reason
    if (request.op === 'comment' || request.op === 'push') return
    Object.assign(p, result.value)
    if (request.op === 'pair') joinIdentity(w.state, p)
    p.approval = null
    return saveRecord(w, p)
  }
  async function finishMerge(w: Workspace, p: PullRequest, head: string, base: string): Promise<PrReason | undefined> {
    if (!open(p) || p.github || !p.local) return 'blocked'
    const current = await remote.inspect(w.root, p)
    if ('reason' in current) return current.reason
    if (current.value.dirty) return 'dirty'
    if (current.value.head !== head || current.value.base !== base || head === base) return 'stale'
    w.state.integrated.push(p.id)
    return
  }
  async function copyEditedTickets(w: Workspace, p: PullRequest, action: Extract<PrAction, { kind: 'edit' }>) {
    if (!p.local) return 'unsupported' as const
    const path = p.branch ? w.catalog.branches.get(p.branch) : undefined
    return copyTickets(parts, w.root, path, p, action.copyPackageTickets)
  }
  async function edit(w: Workspace, p: PullRequest, action: PrAction): Promise<PrReason | undefined> {
    if (action.kind === 'assign' && action.contextId) {
      const target = await workContexts.as({ kind: 'user' }).read(w.root, action.contextId)
      if (!('value' in target)) return 'missing'
    }
    if (!editable(p, action)) return localChange(p, action)
    if (!open(p)) return 'blocked'
    if (action.kind === 'edit') {
      const copy = await copyEditedTickets(w, p, action)
      if (copy) return copy
    }
    return saveRecord(w, p)
  }
  async function apply(w: Workspace, p: PullRequest, action: PrAction): Promise<PrReason | undefined> {
    if (action.kind === 'push' || action.kind === 'publish' || action.kind === 'merge') return runAction(w, p, action)
    if (action.kind === 'dependencies') {
      const problem = await changeDependencies(p, w.view.items, action.request, w.root, git)
      return problem ?? saveRecord(w, p)
    }
    if (action.kind === 'remote') return interaction(w, p, action.request)
    if (action.kind === 'integrated') return finishMerge(w, p, action.head, action.base)
    if (action.kind === 'approve') return approve(w, p, action)
    return edit(w, p, action)
  }
  async function runAction(w: Workspace, p: PullRequest, action: PrWrite): Promise<PrReason | undefined> {
    const result = await execute(w, p, action)
    if ('reason' in result) return result.reason
    if (action.kind === 'push') return
    if (action.kind === 'merge') {
      w.state.integrated.push(p.id)
      return
    }
    Object.assign(p, result.value)
    return saveRecord(w, p)
  }
  function sortFavorites(w: Workspace, ids: string[]): PrReason | undefined {
    const sorted = reorder(w.view.favoriteOrder ?? [], ids)
    if (!sorted) return 'invalid'
    w.state.favoriteOrder = sorted
  }
  function markFavorite(w: Workspace, p: PullRequest) {
    const order = w.view.favoriteOrder ?? []
    w.state.favoriteOrder = p.favorite ? [...order, p.id] : order.filter((id) => id !== p.id)
  }
  async function syncRemote(w: Workspace) {
    const result = await remote.sync(w.root)
    if ('reason' in result) return result.reason
    w.state.remote = result.value.items
    w.state.login = result.value.login
    w.state.syncedAt = Date.now()
  }

  async function update(w: Workspace, action: PrAction): Promise<PrReason | undefined> {
    if (action.kind === 'favorite-order') return sortFavorites(w, action.ids)
    if (action.kind === 'rank') return priority(w, action.ids)
    if (action.kind === 'sync') return syncRemote(w)
    const p = w.view.items.find((item) => item.id === action.id)
    if (!p) return 'missing'
    if (w.catalog.conflicts.has(p.id)) return 'conflict'
    if (action.kind === 'schedule') return setSelection(w.state, p, action.tickets)
    const failure = await apply(w, p, action)
    if (failure) return failure
    if (action.kind === 'favorite') markFavorite(w, p)
    pruneSelection(w.state, p)
    remember(w.state, p)
  }

  async function change(w: Workspace, revision: number, action: PrAction): Promise<PrResult<PrSnapshot>> {
    if (w.view.revision !== revision) return { reason: 'stale' }
    const failed = await update(w, action)
    if (failed) return { reason: failed }
    if (!saveState(prProfile, w.project, w.state)) return { reason: 'stale' }
    const updated = await read(w.root, w.project)
    return 'reason' in updated ? updated : { value: updated.value.view }
  }

  async function existing(w: Workspace, input: PrCreate): Promise<PrResult<AbsolutePath>> {
    const path = w.catalog.branches.get(input.branch)
    if (!path) return { reason: 'missing' }
    const assigned = await workContexts.assignments(w.root)
    if (!('value' in assigned)) return { reason: 'unavailable' }
    const match = assigned.value.some(
      (link) => link.contextId === input.contextId && link.status === 'present' && link.path === path
    )
    if (!match) return { reason: 'forbidden' }
    const choices = await git.nativeFolders.list(w.root)
    if (!('value' in choices) || !choices.value.some((choice) => choice.path === path && !choice.busy))
      return { reason: 'busy' }
    return { value: path }
  }

  async function reserve(w: Workspace, branch: string, base: string, key: string): Promise<PrResult<AbsolutePath>> {
    const previous = w.state.pending[key]
    if (previous) {
      const real = w.catalog.branches.get(branch)
      return real && real === previous ? { value: real } : { reason: 'stale' }
    }
    if (w.catalog.branches.has(branch)) return { reason: 'conflict' }
    const made = await git.worktrees.create(w.root, {
      kind: 'new',
      base,
      short: key.slice(0, 10),
      pullRequestBranch: branch
    })
    if ('reason' in made) return { reason: made.reason === 'exists' ? 'conflict' : 'unavailable' }
    const path = (await checkouts(w.root, git)).get(branch)
    if (!path) return { reason: 'missing' }
    w.state.pending[key] = path
    if (!saveState(prProfile, w.project, w.state)) return { reason: 'stale' }
    return { value: path }
  }
  async function validate(w: Workspace, input: PrCreate): Promise<PrReason | undefined> {
    const { branch, base, contextId } = input
    if (!input.title.trim() || !isSafeRefName(branch) || !isSafeRefName(base) || branch === base) return 'invalid'
    const context = await workContexts.as({ kind: 'user' }).read(w.root, contextId)
    if (!('value' in context)) return 'missing'
    if (context.value.state && context.value.state !== 'active') return 'blocked'
  }
  function duplicate(found: PullRequest, input: PrCreate): PrResult<PullRequest> {
    if (
      found.local &&
      found.contextId === input.contextId &&
      found.base === input.base &&
      found.worktree &&
      found.title === input.title
    )
      return { value: found }
    return { reason: 'conflict' }
  }
  async function create(w: Workspace, input: PrCreate): Promise<PrResult<PullRequest>> {
    const { contextId, branch, base } = input
    const failure = await validate(w, input)
    if (failure) return { reason: failure }
    const found = w.view.items.find((p) => open(p) && p.branch === branch)
    if (found) return duplicate(found, input)
    const key = files.hash.sha256OfText(JSON.stringify([w.project, contextId, branch, base]))
    const checkout = input.reuse ? await existing(w, input) : await reserve(w, branch, base, key)
    if ('reason' in checkout) return checkout
    const path = checkout.value
    const assigned = await workContexts.assign(w.root, contextId, path)
    if (!('value' in assigned)) return { reason: 'conflict' }
    const item = newRecord('pr-' + key.slice(0, 20), input)
    item.worktree = path
    const copy = await copyTickets(parts, w.root, path, item, input.copyPackageTickets)
    if (copy) return { reason: copy }
    const stored = await persist(files, path, item)
    if ('value' in stored) {
      delete w.state.pending[key]
      w.state.order = [...w.view.items.filter(open).map((p) => p.id), item.id]
      if (!saveState(prProfile, w.project, w.state)) return { reason: 'stale' }
    }
    return stored
  }

  return {
    list: (root: AbsolutePath) => using<PrSnapshot>(root, false, async (w) => ({ value: w.view })),
    inspect: (root: AbsolutePath, id: string) =>
      using<PrInspection>(root, false, async (w) => {
        const pr = w.view.items.find((item) => item.id === id)
        if (!pr) return { reason: 'missing' }
        if (w.catalog.conflicts.has(id)) return { reason: 'conflict' }
        const result = await remote.inspect(root, pr)
        if ('reason' in result) return result
        const workflows = await prChecks(parts, root, pr, result.value.head)
        return { value: { ...result.value, workflows } }
      }),
    change: (root: AbsolutePath, revision: number, action: PrAction) =>
      using<PrSnapshot>(root, true, (w) => change(w, revision, action)),
    create: (root: AbsolutePath, input: PrCreate) => using<PullRequest>(root, true, (w) => create(w, input))
  }
}

/** Lokale, konfliktfreie PR-Dateien für die Projektkarte. Keine Projektbindung, kein Netz. */
export async function projectPullRequests(files: EnvironmentFiles, root: AbsolutePath, git: Git) {
  const catalog = await scan(files, root, git)
  return [...catalog.records.values()].filter(({ item }) => !catalog.conflicts.has(item.id)).map(({ item }) => item)
}
