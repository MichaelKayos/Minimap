import { sendTag } from './administration'
import { removeStash } from './panel-stash'
import { saveConflict } from './conflict-resolution'
import { runRebasePlan } from './rebase-plan'
import { configuredRemoteNames } from '../../shared/git/remotes'
import { runRevision } from './revision-edit'
import { deleteRemote } from './panel-delete'
import { preview, discardFiles, type Selection } from './panel-discard'
/**
 * Die schreibenden Aktionen der Git-Leiste (ADR 0022, git-integration/04).
 * Höchstens eine je Ordner zugleich: Eine zweite, während die erste läuft,
 * endet sofort mit `busy` (auch aus einem zweiten Fenster derselben Umgebung).
 * Nur im Hauptordner (I12): Ohne Repo `missing`, in einem Worktree `worktree`.
 * Die Befehle laufen in der Wurzel des Checkouts, weil `git status` die Pfade
 * von dort aus nennt. Danach liest `refresh` den Zustand gleich neu, wie die
 * Aktion auch ausging. Jede Aktion endet mit einem `GitActionOutcome`, nie mit
 * einer Ausnahme.
 */
import type path from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { failureReason, lastOutputLine } from '../../shared/git/action-outcome'
import { visibleArgs } from '../../shared/git/action-args'
import { parseCheckoutStatus } from '../../shared/git/checkout-status'
import { panelCommit } from './panel-commit'
import { intended, publishCommit, publishThrough } from './panel-push'
import type { PanelRun, PanelQuestion } from './panel-run'
import { actionResources, type Resources } from './action-resources'
import { pathRulesFor } from '../platform'
import { gitMessageOf } from '../../shared/git/git-message'
import {
  isVisibleAction,
  type GitAction,
  type GitActionReason,
  type GitActionOutcome,
  type VisibleAction
} from '../../shared/git/git-actions'
import type { CheckoutLease } from '../ports/native-folders'
import type { PathPlatform } from '../../shared/path-containment'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'
import { commitLocation } from './commit-review'
import { runQuiet } from './quiet-actions'
import { runVisibleGit, type VisibleGitParts, type VisibleGitRun } from './visible-git'

interface GitActionParts {
  cli: GitCli
  files: GitFiles
  visible: VisibleGitParts
  /** Nach jeder Aktion: den Zustand des Checkouts in den Fenstern des Ordners gleich neu lesen. */
  refresh(folder: AbsolutePath): void
  platform: PathPlatform
  paths?: path.PlatformPath
}

/** Ein Lauf aus einem Fenster: dessen `id`, die `requestId` der Anfrage und wohin die Ausgabe des Terminals geht. */
export interface ActionCaller {
  page: number
  requestId: number
  current?(): boolean
  authorize?: GitAuthorization
  confirm?(question: PanelQuestion): Promise<boolean>
  publishing?(force: boolean): void
  output(data: string): void
  prompt(): void
}

export type GitAuthorization = (
  folder: AbsolutePath,
  root: string,
  action: GitAction,
  caller: ActionCaller
) => Promise<CheckoutLease | GitActionReason>

interface Request {
  page: number
  current(): boolean
  cancel(): void
  visible?: VisibleGitRun
  unsafe?: boolean
  settled?: Promise<void>
}

function requestFor(caller: ActionCaller): Request {
  let cancelled = false
  return {
    page: caller.page,
    current: () => !cancelled && caller.current?.() !== false,
    cancel() {
      if (cancelled) return
      cancelled = true
      if (this.visible?.cancel()) this.settled = new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }
}

const fail = (reason: GitActionReason, gitMessage?: string): GitActionOutcome =>
  gitMessage === undefined ? { ok: false, reason } : { ok: false, reason, gitMessage }

/** Zeitüberschreitung belegt nicht, dass die Änderung ausgeblieben ist. */
function portReason(reason: string): GitActionReason {
  if (reason === 'cancelled' || reason === 'uncertain' || reason === 'refused' || reason === 'missing') return reason
  return 'failed'
}

/** Die Aktionen, die vorher einen Upstream brauchen (I14: der erste Push geht mit `push-upstream`). */
const NEEDS_UPSTREAM: readonly GitAction['kind'][] = ['pull', 'push']

/** Alte Anfragen bereits vor der Ordnerwahl und jeder Rückfrage ablehnen. */
function unsupported(action: GitAction) {
  if (action.kind === 'discard') return action.untracked.length > 0 && !action.proof
  if (action.kind === 'stash-pop' || action.kind === 'stash-drop') return !action.hash || !action.proof
  if (action.kind === 'delete-remote-branch') return !action.tip || !action.proof
  if (action.kind === 'stash-apply') return !action.hash
  return action.kind === 'force-push'
}

/** Keine URL und keine ausgedachte Gegenstelle aus der Oberfläche als Fetch-Quelle übernehmen. */
async function selectedRemoteExists(run: PanelRun, action: VisibleAction) {
  if (action.kind !== 'fetch' || !action.source) return true
  const listed = await run.cli.pushRemotes(run.target.root)
  return (
    !('reason' in listed) && listed.exitCode === 0 && configuredRemoteNames(listed.stdout).has(action.source.remote)
  )
}

export function createGitActions(parts: GitActionParts) {
  const paths = parts.paths ?? pathRulesFor(parts.platform)
  const resources = actionResources(parts.files, paths, parts.platform)
  const pendingReview = new Map<string, Set<string>>()
  const runs = new Map<string, Request>()
  let disposed = false
  const runKey = (page: number, requestId: number): string => `${page}:${requestId}`

  async function checkoutAfter(repo: string) {
    const run = await parts.cli.status(repo)
    return 'reason' in run || run.exitCode !== 0 ? undefined : parseCheckoutStatus(run.stdout)
  }

  async function quiet(
    repo: string,
    action: Exclude<GitAction, VisibleAction>,
    request: Request,
    validate: () => Promise<boolean>
  ): Promise<GitActionOutcome> {
    const current = () => !request.unsafe && request.current()
    const cli =
      parts.cli.guarded?.(current, validate, () => {
        request.unsafe = true
      }) ?? parts.cli
    const run = await runQuiet(cli, repo, action, request.current, validate)
    if ('reason' in run && run.reason === 'timeout') request.unsafe = true
    if (request.unsafe) return fail('uncertain')
    if ('reason' in run && run.reason === 'refused' && !request.current()) return fail('cancelled')
    if ('reason' in run) return fail(portReason(run.reason))
    if (run.exitCode === 0) return { ok: true }
    const reason = failureReason(action, run.exitCode, await checkoutAfter(repo))
    if (reason === 'failed' && action.kind === 'delete-branch' && !action.force) {
      // `branch -d` endet bei jedem Grund mit 1; nicht zusammengeführt ist er, wenn HEAD ihn nicht enthält.
      const merged = await parts.cli.isMerged(repo, action.branch, 'HEAD')
      if (!('reason' in merged) && merged.exitCode === 1) return fail('not-merged', gitMessageOf(run))
    }
    return fail(reason, gitMessageOf(run))
  }

  async function upstreamProblem(repo: string, action: VisibleAction, request: Request) {
    if (!NEEDS_UPSTREAM.includes(action.kind)) return
    const before = await checkoutAfter(repo)
    if (!request.current()) return fail('cancelled')
    if (!before) return fail('failed')
    return before.ahead === null ? fail('no-upstream') : undefined
  }

  function panel(
    target: Resources,
    caller: ActionCaller,
    request: Request,
    validate: () => Promise<boolean>
  ): PanelRun {
    const current = () => !request.unsafe && request.current()
    return {
      cli: parts.cli,
      files: parts.files,
      target,
      current,
      validate,
      pendingReview,
      uncertain: () => {
        request.unsafe = true
      },
      confirm: (question) => (current() && caller.confirm ? caller.confirm(question) : Promise.resolve(false)),
      async launch(args, verify, { indexFile, publishing } = {}) {
        if (!current()) return { reason: 'cancelled' }
        if (publishing !== undefined) caller.publishing?.(publishing)
        const run = runVisibleGit(parts.visible, target.root, args, {
          output: (text) => {
            if (current()) caller.output(text)
          },
          prompt: () => {
            if (current()) caller.prompt()
          },
          validate: async () => (await validate()) && current() && (await verify()) && current(),
          current,
          ...(indexFile && { indexFile })
        })
        request.visible = run
        const end = await run.done
        await request.settled
        delete request.visible
        if ('reason' in end && end.reason === 'lost') request.unsafe = true
        return end
      }
    }
  }

  async function push(run: PanelRun, action: Extract<VisibleAction, { kind: 'push' | 'push-upstream' }>) {
    const source = action.source
    if (!source || source.location !== commitLocation(run.target)) return fail('refused')
    if (action.kind === 'push-upstream' && action.branch !== source.branch) return fail('refused')
    const to = await intended(run, source, action.kind === 'push-upstream' ? action.remote : undefined)
    if (!to) return fail('refused')
    if (action.kind === 'push' && action.through) return publishThrough(run, to, source.head, action.through)
    return publishCommit(run, to, source.head)
  }

  async function visible(run: PanelRun, action: VisibleAction, request: Request): Promise<GitActionOutcome> {
    const repo = run.target.root
    const problem = await upstreamProblem(repo, action, request)
    if (problem) return problem
    if (!run.current()) return fail('cancelled')
    if (action.kind === 'push' || action.kind === 'push-upstream') return push(run, action)
    const args = visibleArgs(action)
    if (!args) return fail('refused')
    const end = await run.launch(args, () => selectedRemoteExists(run, action))
    if ('reason' in end) {
      if (end.reason === 'lost') return fail('uncertain')
      if (end.reason === 'interrupted') return fail(action.kind === 'fetch' ? 'cancelled' : 'uncertain')
      return fail(end.reason)
    }
    if (end.exitCode === 0) return { ok: true }
    const reason = failureReason(action, end.exitCode, await checkoutAfter(repo), end.output)
    return fail(reason, gitMessageOf({ stderr: lastOutputLine(end.output) ?? '' }))
  }

  function dispatch(action: GitAction, request: Request, run: PanelRun) {
    if (action.kind === 'amend' || (action.kind === 'commit' && action.manual)) return panelCommit(run, action)
    if (action.kind === 'stash-pop' || action.kind === 'stash-drop') return removeStash(run, action)
    if (action.kind === 'publish-tag') return sendTag(run, action)
    if (action.kind === 'delete-remote-branch') return deleteRemote(run, action)
    if (action.kind === 'discard' && action.untracked.length) return discardFiles(run, action)
    if (isVisibleAction(action)) return visible(run, action, request)
    return localAction(action, request, run)
  }
  function localAction(action: Exclude<GitAction, VisibleAction>, request: Request, run: PanelRun) {
    if (action.kind === 'interactive-rebase')
      return runRebasePlan(run, action.edit, paths.join, (validate) =>
        quiet(run.target.root, action, request, validate)
      )
    if (action.kind === 'resolve-file') return saveConflict(run, action.resolution)
    if (action.kind === 'revision')
      return runRevision(run, action.edit, paths.join, (validate) => quiet(run.target.root, action, request, validate))
    return quiet(run.target.root, action, request, run.validate)
  }

  async function execute(
    folder: AbsolutePath,
    action: GitAction,
    caller: ActionCaller,
    request: Request
  ): Promise<GitActionOutcome> {
    const target = await resources.resolve(folder)
    if (!request.current()) return fail('cancelled')
    if (typeof target === 'string') return fail(target)
    if ((action.kind === 'commit' || action.kind === 'amend') && action.review?.location !== commitLocation(target))
      return fail('refused')
    if (resources.occupied(target)) return fail('busy')
    const permission = await caller.authorize?.(folder, target.root, action, { ...caller, current: request.current })
    if (typeof permission === 'string') return fail(request.current() ? permission : 'cancelled')
    const release = resources.reserve(target)
    try {
      if (!release) return fail('busy')
      const validate = () => resources.matches(folder, target, parts.cli, permission?.checkWriters)
      if (!request.current()) return fail('cancelled')
      const valid = await validate()
      if (!request.current()) return fail('cancelled')
      if (!valid) return fail('refused')
      return await dispatch(action, request, panel(target, caller, request, validate))
    } finally {
      // Ohne bestätigtes Prozessende bleibt die Arbeitskopie bis zum App-Ende geschützt.
      if (!request.unsafe) {
        release?.()
        permission?.dispose()
      }
      if (release) parts.refresh(folder)
    }
  }

  async function run(folder: AbsolutePath, action: GitAction, caller: ActionCaller): Promise<GitActionOutcome> {
    if (disposed || caller.current?.() === false) return fail('cancelled')
    if (unsupported(action)) return fail('refused')
    const key = runKey(caller.page, caller.requestId)
    if (runs.has(key)) return fail('busy')
    const request = requestFor(caller)
    runs.set(key, request)
    try {
      return await execute(folder, action, caller, request)
    } catch {
      return fail('failed')
    } finally {
      runs.delete(key)
    }
  }

  function terminal(page: number, requestId: number) {
    const request = runs.get(runKey(page, requestId))
    return request?.current() ? request.visible : undefined
  }

  return {
    async previewDiscard(folder: string, selection: Selection) {
      const target = await resources.resolve(folder)
      if (typeof target === 'string') return null
      return (await preview({ ...parts, target }, selection))?.proof ?? null
    },
    run,
    input: (page: number, requestId: number, data: string): void => terminal(page, requestId)?.input(data),
    resize: (page: number, requestId: number, cols: number, rows: number): void =>
      terminal(page, requestId)?.resize(cols, rows),
    cancel: (page: number, requestId: number): void => runs.get(runKey(page, requestId))?.cancel(),
    cancelPage(page: number): void {
      for (const entry of runs.values()) if (entry.page === page) entry.cancel()
    },
    dispose(): void {
      disposed = true
      for (const entry of runs.values()) entry.cancel()
    }
  }
}
