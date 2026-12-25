import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { GitActionOutcome, GitActionReason, PullMode, VisibleAction } from '../../../shared/git/git-actions'
import type { CommitReview, WorkingState } from '../../../shared/git/working-changes'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { remoteChoice } from '../git-bar/sync-rules'
import { latest } from '../util/latest'
import { useGitActionsStore } from './git-actions'
import { useGitHistoryStore } from './git-history'
import { useGitWorkingStore } from './git-working'

/** Scheitern eines sichtbaren Sync-Schritts für die Zeile unter dem Kopf. */
interface SyncFailure {
  action: VisibleAction
  reason: GitActionReason
  gitMessage?: string | undefined
  /** Push nach „Commit & Push“ scheiterte: der Commit blieb bestehen. */
  commitKept?: boolean | undefined
}

/** Offene Remote-Auswahl für den ersten Push ohne Upstream bei mehreren Remotes (I14). */
export interface RemotePicker {
  branch: string
  remotes: string[]
  preferred: string
  target?: boolean
}

/** Nahtstelle für Ticket 09: übernimmt Pull bei `diverged` (Dialog „Mergen / Rebasen / Abbrechen“). */
type DivergedHandler = () => Promise<boolean>

/**
 * Fetch, Pull und Push in der Git-Leiste (git-integration/08, I4–I8, I14, I22):
 * läuft nur auf Klick, nie im Hintergrund; merkt Stand des letzten Fetch und
 * Remotes; fragt vor Pull nach laufenden Sessions (I4); setzt beim ersten Push
 * den Upstream (I14). Für Ticket 09 bietet `setDivergedHandler` und `pullMode` eine klare Nahtstelle.
 */
export const useGitSyncStore = defineStore('git-sync', () => {
  const actions = useGitActionsStore()
  const working = useGitWorkingStore()
  const history = useGitHistoryStore()

  const fetchedAt = ref<number | null>(null)
  const remotes = ref<string[]>([])
  const shallow = ref(false)
  const failure = shallowRef<SyncFailure>()
  const remotePicker = shallowRef<RemotePicker>()
  let resolveRemote: ((remote: string | undefined) => void) | undefined
  let divergedHandler: DivergedHandler | undefined
  const nextInfo = latest()

  /** Liest Zeitpunkt des letzten Fetch und Remotes (rein lesend, kein Fetch). */
  async function loadSyncInfo(): Promise<void> {
    const current = nextInfo()
    try {
      const answer = await api.gitBar.syncInfo()
      if (!current() || !answer.ok) return
      fetchedAt.value = answer.fetchedAt
      remotes.value = answer.remotes
      shallow.value = !!answer.shallow
    } catch (error) {
      reportError('Sync-Stand der Git-Leiste lesen', error)
    }
  }

  function reloadAfterSync(): void {
    void working.load()
    void history.load()
    void loadSyncInfo()
  }

  function clearFailure(): void {
    failure.value = undefined
  }

  function recordFailure(
    action: VisibleAction,
    result: Extract<GitActionOutcome, { ok: false }>,
    commitKept?: boolean
  ): void {
    if (result.reason === 'cancelled') return
    failure.value = {
      action,
      reason: result.reason,
      gitMessage: result.gitMessage,
      ...(commitKept ? { commitKept: true } : {})
    }
  }

  /** Öffnet den Remote-Dialog für `push -u` bei mehreren Remotes (I14). */
  function pickRemote(branch: string, list: string[], preferred: string, target = false): Promise<string | undefined> {
    if (remotePicker.value) return Promise.resolve(undefined)
    return new Promise((resolve) => {
      resolveRemote = resolve
      remotePicker.value = { branch, remotes: list, preferred, ...(target && { target }) }
    })
  }

  function chooseRemote(remote: string): void {
    const finish = resolveRemote
    resolveRemote = undefined
    remotePicker.value = undefined
    finish?.(remote)
  }

  function cancelRemote(): void {
    const finish = resolveRemote
    resolveRemote = undefined
    remotePicker.value = undefined
    finish?.(undefined)
  }

  /** Nahtstelle für Ticket 09: registriert den Ablauf nach `diverged` beim Pull. */
  function setDivergedHandler(handler: DivergedHandler | undefined): void {
    divergedHandler = handler
  }

  /** Fetch nur auf Klick (I7), ohne Session-Rückfrage (I4). */
  async function fetch(source?: { remote: string; unshallow: boolean }): Promise<boolean> {
    failure.value = undefined
    const action: VisibleAction = { kind: 'fetch', ...(source && { source }) }
    const result = await actions.run(action)
    reloadAfterSync()
    if (!result.ok) recordFailure(action, result)
    return result.ok
  }

  /** Pull mit gegebenem Modus (`ff-only`, `merge`, `rebase`); auch für Ticket 09. */
  async function pullMode(mode: PullMode): Promise<GitActionOutcome> {
    failure.value = undefined
    const action: VisibleAction = { kind: 'pull', mode }
    if (!(await actions.preflight(action))) return { ok: false, reason: 'cancelled' }
    const result = await actions.run(action)
    reloadAfterSync()
    return result
  }

  /** Pull: spult vor (`ff-only`, I8); bei `diverged` übernimmt Ticket 09 oder die Leiste nennt den Grund. */
  async function pull(): Promise<boolean> {
    const result = await pullMode('ff-only')
    if (result.ok) return true
    if (result.reason === 'diverged' && divergedHandler) return divergedHandler()
    recordFailure({ kind: 'pull', mode: 'ff-only' }, result)
    return false
  }

  /** Erster Push ohne Upstream (`push -u`, I14): direkt bei einem Remote, sonst nach Wahl. */
  function unavailable() {
    recordFailure({ kind: 'push' }, { ok: false, reason: 'no-destination' })
  }
  async function firstPush(branch: string, review?: CommitReview) {
    if (!review?.firstTargets) await loadSyncInfo()
    const names = review?.firstTargets?.map((row) => row.remote) ?? remotes.value
    if (!names.length && review?.firstTargets) return unavailable()
    const choice = remoteChoice(names)
    const remote = review?.chooseRemote
      ? await pickRemote(branch, names, '')
      : choice.kind === 'direct'
        ? choice.remote
        : await pickRemote(branch, choice.remotes, choice.preferred)
    if (!remote) return
    const targets = review?.firstTargets?.find((row) => row.remote === remote)?.targets
    if (!targets || !review || (targets.length === 1 && targets[0] === branch)) return { remote, source: review }
    if (!targets.length) return unavailable()
    const firstTarget = await pickTarget(branch, remote, targets)
    if (firstTarget) return { remote, source: { ...review, firstTarget } }
  }
  async function pickTarget(branch: string, remote: string, targets: string[]) {
    const labels = targets.map((name) => remote + '/' + name)
    const selected = await pickRemote(branch, labels, '', true)
    if (selected) return targets[labels.indexOf(selected)]
  }

  async function selectTarget(review: CommitReview) {
    const push = review.push
    if (!push?.choices) return review
    const target = await pickTarget(review.branch, push.remote, push.choices)
    if (target) return { ...review, push: { ...push, target } }
  }

  async function pushWithUpstream(state: WorkingState, afterCommit?: boolean) {
    if (!state.branch) return false
    const branch = state.branch
    const chosen = await firstPush(branch, state.review)
    if (!chosen) return false
    const { remote, source } = chosen
    const action: VisibleAction = {
      kind: 'push-upstream',
      remote,
      branch,
      ...(source && { source })
    }
    const result = await actions.run(action)
    reloadAfterSync()
    if (!result.ok) recordFailure(action, result, afterCommit)
    return result.ok
  }

  /** Ein abgewiesener Push endet hier. Für einen neuen Auftrag muss das Ziel erneut geprüft werden. */
  async function push(options: { afterCommit?: boolean; through?: string } = {}): Promise<boolean> {
    failure.value = undefined
    const state = working.read.kind === 'read' ? working.read.state : undefined
    if (options.through && (!state?.review?.push || !state.upstream)) return false
    if (state?.branch && state.upstream === null) return pushWithUpstream(state, options.afterCommit)

    const source = state?.review?.push?.choices ? await selectTarget(state.review) : state?.review
    if (state?.review && !source) return false
    const action: VisibleAction = {
      kind: 'push',
      ...(source && { source }),
      ...(options.through && { through: options.through })
    }
    const result = await actions.run(action)
    reloadAfterSync()
    if (result.ok) return true
    recordFailure(action, result, options.afterCommit)
    return false
  }

  return {
    fetchedAt,
    shallow,
    remotes,
    failure,
    remotePicker,
    loadSyncInfo,
    clearFailure,
    chooseRemote,
    cancelRemote,
    setDivergedHandler,
    firstPush,
    selectTarget,
    reloadAfterSync,
    fetch,
    pull,
    pullMode,
    push
  }
})
