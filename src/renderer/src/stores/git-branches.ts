import type { RemoteBranchInfo } from '../../../shared/git/branches'
import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { BranchesInfo, LocalBranch } from '../../../shared/git/branches'
import type { GitAction, GitActionOutcome, GitActionReason } from '../../../shared/git/git-actions'
import type { GitBarReason } from '../../../shared/git/git-bar'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { findSwitchStash, isValidNewBranchName } from '../git-bar/branch-rules'
import { stashLabel } from '../git-bar/stash-rows'
import { latest } from '../util/latest'
import { useDialogsStore } from './dialogs'
import { useGitActionsStore } from './git-actions'
import { useGitHistoryStore } from './git-history'
import { useGitStashesStore } from './git-stashes'
import { useGitSyncStore } from './git-sync'
import { useGitWorkingStore } from './git-working'
import { useGitBarStore } from './git-bar'

/** Was die Leiste über lokale und Remote-Branches weiß. */
type BranchesRead =
  | { kind: 'reading' }
  | { kind: 'read'; info: BranchesInfo }
  | { kind: 'failed'; reason: GitBarReason }

/** Grund einer fehlgeschlagenen Branch-Aktion zum Zeigen als Wort. */
interface BranchOutcome {
  reason: GitActionReason
  gitMessage?: string | undefined
}

/**
 * Branches in der Git-Leiste (git-integration/11, I4–I6, I11, I12, I17–I19, I24, I25):
 * liest lokale Branches und Branches auf `origin`, wechselt mit Session-Schutz und
 * Stash-Angebot bei offenen Änderungen, legt neue Branches an und löscht lokale
 * (`-d`, bei Bedarf `-D`) sowie Remote-Branches (`push origin --delete`).
 */
export const useGitBranchesStore = defineStore('git-branches', () => {
  const read = shallowRef<BranchesRead>({ kind: 'reading' })
  const outcome = shallowRef<BranchOutcome>()
  const newBranchOpen = ref(false)
  const nextList = latest()

  /** Liest lokale und Remote-Branches neu; der alte Stand bleibt bis zur Antwort. */
  async function load(): Promise<void> {
    const current = nextList()
    let answer: BranchesRead
    try {
      const result = await api.gitBar.branches()
      answer = result.ok
        ? {
            kind: 'read',
            info: {
              local: result.local,
              remote: result.remote,
              defaultRemote: result.defaultRemote,
              ...(result.manager && { manager: result.manager })
            }
          }
        : { kind: 'failed', reason: result.reason }
    } catch (error) {
      reportError('Branches der Git-Leiste lesen', error)
      answer = { kind: 'failed', reason: 'git' }
    }
    if (current()) read.value = answer
  }

  function openNewBranch(): void {
    outcome.value = undefined
    newBranchOpen.value = true
  }

  function closeNewBranch(): void {
    newBranchOpen.value = false
  }

  function openRemoteBranches(): void {
    void load()
    void useGitBarStore().showInWorkspace({ kind: 'gitRemoteBranches' })
  }

  /** Bietet beim Zurückwechseln an, den zuvor angelegten Wechsel-Stash wieder anzuwenden (I11). */
  async function offerRestoreStash(targetBranch: string): Promise<void> {
    const stashes = useGitStashesStore()
    if (stashes.read.kind !== 'read') return
    const found = findSwitchStash(stashes.read.stashes, targetBranch)
    if (!found) return
    const texts = m().gitBranches.restoreStash
    const confirmed = await useDialogsStore().confirm({
      title: texts.title,
      body: texts.body(found.index, stashLabel(found), targetBranch),
      action: texts.action,
      name: 'git-branch-restore-stash'
    })
    if (confirmed) await stashes.apply(found, 'stash-pop')
  }

  /** Wechselt per `switch` oder `track`; bei `local-changes` mit „Stashen & wechseln“ (I11, I24). */
  async function performSwitch(
    action: Extract<GitAction, { kind: 'switch' | 'track' }>,
    targetBranch: string
  ): Promise<GitActionOutcome> {
    const actions = useGitActionsStore()
    const working = useGitWorkingStore()
    const history = useGitHistoryStore()
    const stashes = useGitStashesStore()

    if (!(await actions.preflight(action))) return { ok: false, reason: 'cancelled' }

    const previousBranch = working.read.kind === 'read' ? working.read.state.branch : null
    outcome.value = undefined
    let result = await actions.run(action)

    if (!result.ok && result.reason === 'local-changes') {
      const texts = m().gitBranches.stashSwitch
      const confirmed = await useDialogsStore().confirm({
        title: texts.title(targetBranch),
        body: texts.body(previousBranch),
        action: texts.action,
        name: 'git-branch-stash-switch'
      })
      if (!confirmed) return { ok: false, reason: 'cancelled' }
      const stashed = await actions.run({
        kind: 'stash-push',
        message: texts.stashMessage(previousBranch)
      })
      if (!stashed.ok) {
        outcome.value = { reason: stashed.reason, gitMessage: stashed.gitMessage }
        void Promise.all([working.load(), stashes.load()])
        return stashed
      }
      result = await actions.run(action)
    }

    if (result.ok) {
      await Promise.all([load(), working.load(), history.load(), stashes.load()])
      await offerRestoreStash(targetBranch)
    } else {
      if (result.reason !== 'cancelled') outcome.value = { reason: result.reason, gitMessage: result.gitMessage }
      void Promise.all([load(), working.load(), stashes.load()])
    }
    return result
  }

  const switchBranch = (branch: string): Promise<GitActionOutcome> => performSwitch({ kind: 'switch', branch }, branch)

  const checkoutRemote = (branch: string): Promise<GitActionOutcome> =>
    performSwitch({ kind: 'track', remote: 'origin', branch }, branch)

  /** Legt einen neuen Branch vom aktuellen Commit an (`switch -c`) und wechselt dorthin. */
  async function createBranch(rawName: string): Promise<GitActionOutcome> {
    const name = rawName.trim()
    if (!isValidNewBranchName(name)) return { ok: false, reason: 'refused' }
    const actions = useGitActionsStore()
    const working = useGitWorkingStore()
    const history = useGitHistoryStore()
    outcome.value = undefined
    const result = await actions.run({ kind: 'create-branch', branch: name })
    if (result.ok) {
      newBranchOpen.value = false
      void Promise.all([load(), working.load(), history.load()])
    } else if (result.reason !== 'cancelled') {
      outcome.value = { reason: result.reason, gitMessage: result.gitMessage }
    }
    return result
  }

  /** Löscht einen lokalen Branch mit `branch -d`; bei `not-merged` mit `-D` nach deutlicher Rückfrage (I5, I19). */
  async function deleteBranch(branch: LocalBranch): Promise<GitActionOutcome> {
    if (branch.current || branch.worktree !== null) return { ok: false, reason: 'refused' }
    const actions = useGitActionsStore()
    const dialogs = useDialogsStore()
    const texts = m().gitBranches.deleteLocal
    const confirmed = await dialogs.confirm({
      title: texts.title(branch.name),
      body: texts.body(branch.name),
      action: texts.action,
      destructive: true,
      name: 'git-branch-delete'
    })
    if (!confirmed) return { ok: false, reason: 'cancelled' }

    outcome.value = undefined
    let result = await actions.run({ kind: 'delete-branch', branch: branch.name })
    if (!result.ok && result.reason === 'not-merged') {
      const forceConfirmed = await dialogs.confirm({
        title: texts.notMergedTitle(branch.name),
        body: texts.notMergedBody(branch.name),
        action: texts.notMergedAction,
        destructive: true,
        name: 'git-branch-force-delete'
      })
      if (!forceConfirmed) return { ok: false, reason: 'cancelled' }
      result = await actions.run({ kind: 'delete-branch', branch: branch.name, force: true })
    }

    if (result.ok) {
      void Promise.all([load(), useGitWorkingStore().load(), useGitHistoryStore().load()])
    } else if (result.reason !== 'cancelled') {
      outcome.value = { reason: result.reason, gitMessage: result.gitMessage }
    }
    return result
  }

  /** Fetch über `useGitSyncStore()` und danach Remote-Branches neu lesen. */
  async function deleteRemote(row: RemoteBranchInfo) {
    if (!row.proof || !row.tip) return
    outcome.value = undefined
    const result = await useGitActionsStore().run({
      kind: 'delete-remote-branch',
      remote: 'origin',
      branch: row.name,
      proof: row.proof,
      tip: row.tip
    })
    if (!result.ok && result.reason !== 'cancelled')
      outcome.value = { reason: result.reason, gitMessage: result.gitMessage }
    await Promise.all([load(), useGitWorkingStore().load(), useGitHistoryStore().load()])
  }
  async function fetchRemote(): Promise<boolean> {
    const ok = await useGitSyncStore().fetch()
    await load()
    return ok
  }

  function clearOutcome(): void {
    outcome.value = undefined
  }

  return {
    read,
    outcome,
    newBranchOpen,
    load,
    openNewBranch,
    closeNewBranch,
    openRemoteBranches,
    switchBranch,
    checkoutRemote,
    createBranch,
    deleteBranch,
    manageBranches() {
      const manager = read.value.kind === 'read' ? read.value.info.manager : undefined
      if (manager) api.app.openExternal({ url: manager.url })
    },
    deleteRemote,
    fetchRemote,
    clearOutcome
  }
})
