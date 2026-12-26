/**
 * Die Pull Requests einer Umgebung (native-pull-requests): Datensätze aus Arbeitskopien und Branches, private Rangfolge und
 * der Abgleich mit Git und der Plattform, dazu nur bei GitHub das regelmäßige Lesen (`watch.ts`) und die Ansprüche der
 * Rechner (`claims.ts`).
 */
import { copyTickets } from './package-tickets'
import { localChange } from './notes'
import type { AbsolutePath } from '../../shared/brands'
import type { FastlaneTarget } from '../../shared/pull-request-claim'
import type { PrRemote } from '../../shared/pr-remote'
import { changeDependencies } from './dependencies'
import { prChecks } from './checks'
import { passed } from '../../shared/pr-checks'
import { samePullRequest, type PrPlatform } from '../../shared/pr-platform'
import {
  checksBeforeResend,
  type PrAction,
  type PrCreate,
  type PrInspection,
  type PrReason,
  type PrResult,
  type PrSnapshot,
  type PullRequest
} from '../../shared/pull-requests'
import type { CheckoutLease } from '../ports/native-folders'
import type { BranchTip, HandoverOrder, PrWrite } from '../ports/pull-request-git'
import { withBranches } from './branches'
import { createCreation } from './create'
import { fastlaneAt, setFastlane } from './fastlane'
import { persist, scan } from './files'
import { handOver } from './hand-over'
import { createLive } from './live'
import { recordMerges } from './merged-records'
import { markFavorite, sortFavorites, sortOpen } from './order'
import { placeOf, placesOf } from './place'
import { createProjectLock } from './project-lock'
import { editable, hasBlockers, reviewed, setSelection } from './rules'
import { pruneSelection, joinIdentity, loadState, remember, saveState, snapshot, type ProjectState } from './state'
import { createSync } from './sync'
import { open, type PrParts, type Workspace } from './workspace'

export { projectPullRequests } from './files'
export { ensurePersonal } from './personal'
export type { PrParts } from './workspace'
export { createReads } from './reads'
export { sourcePlatform } from './source-platform'
export { linkSession } from './place'
export { listedTickets } from './records'
export { glanceOf, MAX_TICKETS, prTickets, questionIn, viewOf } from './view'
export { incrementReader, prTarget } from './automatic'
export { createPullRequestWatch } from './watch'
export { createPullRequestClaims } from './claims'
export { createRecordFeatures } from './record-features'
export type { PullChange } from './watch-compare'

async function guarded<T>(work: () => Promise<PrResult<T>>): Promise<PrResult<T>> {
  try {
    return await work()
  } catch {
    return { reason: 'unavailable' }
  }
}

export function createPullRequests(parts: PrParts) {
  const { files, git, workContexts, prProfile } = parts
  const lock = createProjectLock()
  const remote = parts.ports.pullRequestGit
  const live = createLive(remote)

  /** Der gemerkte Stand eines Projekts; eine laufende Änderung behält ihren, sonst ginge sie verloren. */
  const stateOf = (project: string) => ({
    read: () => loadState(prProfile, project),
    save: (state: ProjectState) => lock.held(project) || saveState(prProfile, project, state)
  })
  async function read(root: AbsolutePath, project: string): Promise<PrResult<Workspace>> {
    const state = loadState(prProfile, project)
    if (!state) return { reason: 'unavailable' }
    live.apply(project, state)
    const [catalog, branches, platform] = await Promise.all([
      scan(files, root, git),
      remote.branches?.(root),
      remote.platform?.(root)
    ])
    // Nur was in den Arbeitskopien liegt, zählt für die Fassung: Neues aus Git macht keine offene Ansicht veraltet.
    const records = [...catalog.records.values()].sort((a, b) => a.item.id.localeCompare(b.item.id))
    const fingerprint = JSON.stringify([
      project,
      state.revision,
      records.map((r) => [r.item.id, r.version, r.item.worktree])
    ])
    const revision = Number.parseInt(files.hash.sha256OfText(fingerprint).slice(0, 12), 16)
    const { items, unassigned } = withBranches(state, catalog, branches)
    // Eine unlesbare Datei ist als solche schon gezählt.
    const contrary = [...catalog.conflicts].filter((id) => !catalog.unreadable.has(id))
    const invalid = catalog.invalid + contrary.length
    const view = { ...snapshot(state, items, invalid, revision), ...(platform && { platform }) }
    for (const item of items) if (catalog.conflicts.has(item.id)) delete item.scheduledTickets
    return { value: { root, project, state, catalog, view, unassigned } }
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
      const run = async (): Promise<PrResult<T>> => {
        const w = await read(root, project)
        return 'reason' in w ? w : work(w.value)
      }
      return write ? (lock.now(project, run) ?? { reason: 'busy' }) : run()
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

  /** Der Stand für eine lokale Entscheidung: Vor der Veröffentlichung reicht Git, das Konto der Plattform zählt nicht. */
  function compared(w: Workspace, p: PullRequest) {
    const local = !p.platform && p.branch && p.base ? remote.local : undefined
    return local ? local(w.root, p) : remote.inspect(w.root, p)
  }

  async function approve(
    w: Workspace,
    p: PullRequest,
    action: Extract<PrAction, { kind: 'approve' }>
  ): Promise<PrReason | undefined> {
    if (hasBlockers(p)) return 'blocked'
    const checked = await compared(w, p)
    if ('reason' in checked) return checked.reason
    if (checked.value.head !== action.head || checked.value.base !== action.base) return 'stale'
    if (checked.value.dirty) return 'dirty'
    if (checked.value.diffMissing) return 'no-diff'
    if (checked.value.incomplete) return 'blocked'
    if (p.platform && !checked.value.checksPassed) return 'blocked'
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

  function alreadyLinked(w: Workspace, id: string, at: Pick<PrPlatform, 'repository' | 'number'>) {
    return w.view.items.some((row) => row.local && row.id !== id && row.platform && samePullRequest(row.platform, at))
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
    if (!open(p) || p.platform || !p.local) return 'blocked'
    const current = await compared(w, p)
    if ('reason' in current) return current.reason
    if (current.value.dirty) return 'dirty'
    if (current.value.head !== head || current.value.base !== base || head === base) return 'stale'
    w.state.integrated.push(p.id)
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
    // Sein Datensatz liegt nur in einem Commit: Ändern lässt er sich erst in einer Arbeitskopie.
    if (!p.local && p.commit && (action.kind === 'edit' || action.kind === 'stage')) return 'unsupported'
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
    if (action.kind === 'fastlane') return setFastlane({ files, remote }, w.root, w.state, p, action.on)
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
      // GitHub trägt der Abgleich nach. Scheitert der Eintrag, bleibt der PR trotzdem gemergt: Das steht im Profil.
      if (p.local && p.platform?.kind === 'azure-devops') await saveRecord(w, { ...p, merged: true, closed: true })
      return
    }
    const { platform } = result.value
    if (platform && alreadyLinked(w, p.id, platform)) return 'conflict'
    Object.assign(p, result.value)
    const failed = await saveRecord(w, p)
    return failed && checksBeforeResend(action) ? 'maybe-written' : failed
  }
  async function save(w: Workspace): Promise<PrResult<PrSnapshot>> {
    if (!saveState(prProfile, w.project, w.state)) return { reason: 'stale' }
    const updated = await read(w.root, w.project)
    return 'reason' in updated ? updated : { value: updated.value.view }
  }
  /** Beim Dienst steht es schon: Scheitert danach der eigene Stand, darf das nicht wie „nicht geschrieben“ klingen. */
  async function saveSent(w: Workspace): Promise<PrResult<PrSnapshot>> {
    const saved = await guarded(() => save(w))
    return 'reason' in saved ? { reason: 'maybe-written' } : saved
  }
  const synchronize = createSync({
    lock,
    async fetch(root, project, signal) {
      const fetched = await remote.fetch?.(root)
      if (signal.aborted) return { reason: 'cancelled' }
      const w = await read(root, project)
      const linked = 'value' in w ? w.value.view.items.filter((p) => p.local) : []
      const list = await remote.sync(
        root,
        signal,
        linked.flatMap((p) => p.platform ?? [])
      )
      // Ohne Plattform genügt, was der Git-Server nennt.
      const gitOnly = 'reason' in list && list.reason === 'unsupported' && !!fetched && 'value' in fetched
      return gitOnly ? { value: undefined } : list
    },
    async store(root, project, list) {
      const w = await read(root, project)
      if ('reason' in w) return w
      if (!list) return { value: w.value.view }
      await recordMerges(files, w.value.catalog, list.items)
      Object.assign(w.value.state, { remote: list.items, login: list.login, syncedAt: Date.now() })
      return save(w.value)
    }
  })

  function found(w: Workspace, id: string): PrResult<PullRequest> {
    const pr = w.view.items.find((item) => item.id === id)
    if (!pr) return { reason: 'missing' }
    return w.catalog.conflicts.has(id) ? { reason: 'conflict' } : { value: pr }
  }

  async function comparedLocally(root: AbsolutePath, pr: PullRequest): Promise<PrResult<PrInspection>> {
    const compared = await remote.local?.(root, pr)
    if (!compared) return { reason: 'no-diff' }
    return 'reason' in compared || !pr.platform ? compared : { value: { ...compared.value, onlyLocal: true } }
  }

  async function update(w: Workspace, action: PrAction): Promise<PrReason | undefined> {
    if (action.kind === 'favorite-order') return sortFavorites(w, action.ids)
    if (action.kind === 'rank') return sortOpen(w, action.ids)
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
    try {
      const failed = await update(w, action)
      if (failed) return { reason: failed }
      return checksBeforeResend(action) ? await saveSent(w) : await save(w)
    } finally {
      // Auch nach einem Fehler: Der Dienst kann schon geschrieben haben.
      if (['push', 'publish', 'merge', 'remote', 'fastlane'].includes(action.kind)) synchronize.written(w.project)
    }
  }

  const create = createCreation(parts)

  return {
    list: (root: AbsolutePath) => using<PrSnapshot>(root, false, async (w) => ({ value: w.view })),
    /** Die Liste und dazu die Branches ohne Pull Request. */
    backlog: (root: AbsolutePath) =>
      using<PrSnapshot & { unassigned: BranchTip[] }>(root, false, async ({ view, unassigned }) => ({
        value: { ...view, unassigned }
      })),
    /** `local`: nur der Vergleich aus lokalen Commits, ohne auf die Plattform zu warten. */
    inspect: (root: AbsolutePath, id: string, signal?: AbortSignal, local = false) =>
      using<PrInspection>(root, false, async (w) => {
        const hit = found(w, id)
        if ('reason' in hit) return hit
        const pr = hit.value
        const result = local ? await comparedLocally(root, pr) : await remote.inspect(root, pr, signal)
        if (signal?.aborted) return { reason: 'cancelled' }
        if ('reason' in result) return result
        const workflows = await prChecks(parts, root, pr, result.value.head)
        return { value: { ...result.value, workflows } }
      }),
    /** Holt den Stand vom Git-Server und von GitHub, ohne das Projekt zu sperren oder etwas zu speichern (`live.ts`). */
    async refresh(root: AbsolutePath, asked?: boolean): Promise<PrResult<object>> {
      const now = await using(root, false, async ({ project, state }) => ({ value: { project, known: state.remote } }))
      if ('reason' in now) return now
      await live.refresh(root, now.value.project, now.value.known, asked)
      return { value: {} }
    },
    /** Übergibt ihn dem Autopiloten oder nimmt das zurück; die nächste Liste zeigt es sofort. `may`: gegen den frischen Stand. */
    handOver: (root: AbsolutePath, project: string, pr: PullRequest, order: Omit<HandoverOrder, 'number'>) =>
      handOver({ remote, live }, root, project, pr, order).finally(() => synchronize.written(project)),
    /** Warum der jüngste Abgleich mit GitHub im Hintergrund scheiterte. */
    syncProblem: live.problem,
    /** Wann zuletzt vom Git-Server geholt wurde und ob der jüngste Versuch scheiterte. */
    fetched: live.fetched,
    /** Auf GitHub nicht mehr offen, auch wenn der Datensatz auf dem Rechner das noch nicht weiß. */
    isGone: live.isGone,
    /** Seine Tickets am Commit auf GitHub oder an der Spitze seines Branches. */
    ticketsAt: live.tickets,
    /** Hält die Sperre des Projekts erst beim Übernehmen, nicht während des Abrufs. */
    sync: (root: AbsolutePath, signal: AbortSignal) =>
      guarded<PrSnapshot>(async () => {
        const bound = await workContexts.projectId(root)
        return 'value' in bound ? synchronize.run(root, bound.value, signal) : { reason: 'unavailable' }
      }),
    /** Ändert nichts am Stand von Minimap und hält darum keine Sperre. */
    fetchCommits: (root: AbsolutePath, id: string) =>
      using<true>(root, false, async (w) => {
        const hit = found(w, id)
        return 'reason' in hit ? hit : ((await remote.fetchCommits?.(root, hit.value)) ?? { reason: 'unsupported' })
      }),
    place: (root: AbsolutePath, id: string) => using(root, false, async (w) => placeOf(w.view.items, w.catalog, id)),
    places: (root: AbsolutePath) => using(root, false, async (w) => ({ value: placesOf(w.view.items, w.catalog) })),
    change: (root: AbsolutePath, revision: number, action: PrAction) =>
      using<PrSnapshot>(root, true, (w) => change(w, revision, action)),
    /**
     * Fastlane über die Nummer, auch ohne Datensatz (workflows/90). Sie eilt: Es zählt der gemerkte Stand von GitHub, die
     * Datensätze aller Worktrees liest sie nicht. Einen dort unbekannten Pull Request bringt der nächste Abgleich.
     */
    setFastlane: (root: AbsolutePath, target: FastlaneTarget) =>
      guarded<null>(async () => {
        const bound = await workContexts.projectId(root)
        const store = 'value' in bound ? stateOf(bound.value) : undefined
        const refused = await fastlaneAt({ files, remote }, root, target, store)
        // Eine Liste, die gerade noch geholt wird, kennt das neue Label nicht.
        if (!refused && 'value' in bound) synchronize.written(bound.value)
        return refused ? { reason: refused } : { value: null }
      }),
    create: (root: AbsolutePath, input: PrCreate) => using<PullRequest>(root, true, (w) => create(w, input))
  }
}
