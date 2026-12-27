import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type { GitActionReason, OpenOperation } from '../../../shared/git/git-actions'
import type { WorkingState } from '../../../shared/git/working-changes'
import { m } from '../composables/use-i18n'
import { abortConfirmBody, canContinueOperation, claudeConflictRequest, conflictPaths } from '../git-bar/conflict-rules'
import { useDialogsStore } from './dialogs'
import { useGitActionsStore } from './git-actions'
import { useGitCheckoutStore } from './git-checkout'
import { useGitHistoryStore } from './git-history'
import { useGitSyncStore } from './git-sync'
import { useGitWorkingStore } from './git-working'
import { useNewSessionStore } from './new-session'

/** Offene Rückfrage bei auseinandergelaufenen Branches beim Pull (I8). */
export interface DivergedPrompt {
  branch: string | null
  upstream: string | null
  ahead: number
  behind: number
}

/** Scheitern von Abbrechen oder Fortsetzen für die Zeile in der Konflikt-Leiste. */
interface ConflictFailure {
  step: 'abort' | 'continue'
  reason: GitActionReason
  gitMessage?: string | undefined
}

/**
 * Pull bei Divergenz und Konflikte nach Merge oder Rebase (git-integration/09,
 * I4, I8, I9, I23): fragt bei `diverged` nach „Mergen“, „Rebasen“ oder
 * „Abbrechen“ gegen den Upstream; führt `merge/rebase --abort` nach destruktiver
 * Rückfrage aus; startet „Mit Claude lösen“ im Hauptordner; setzt nach
 * gelösten Konflikten mit `merge/rebase --continue` fort.
 */
export const useGitConflictsStore = defineStore('git-conflicts', () => {
  const actions = useGitActionsStore()
  const sync = useGitSyncStore()
  const working = useGitWorkingStore()
  const history = useGitHistoryStore()
  const checkout = useGitCheckoutStore()
  const dialogs = useDialogsStore()
  const newSession = useNewSessionStore()

  const diverged = shallowRef<DivergedPrompt>()
  const failure = shallowRef<ConflictFailure>()
  const busy = computed(() => actions.running !== undefined)
  let resolveDiverged: ((choice: OpenOperation | undefined) => void) | undefined

  function askDiverged(): Promise<OpenOperation | undefined> {
    const state = working.read.kind === 'read' ? working.read.state : undefined
    const status = checkout.checkout
    return new Promise((resolve) => {
      resolveDiverged = resolve
      diverged.value = {
        branch: state?.branch ?? null,
        upstream: state?.upstream ?? null,
        ahead: status?.ahead ?? 0,
        behind: status?.behind ?? 0
      }
    })
  }

  function chooseDiverged(mode: OpenOperation): void {
    const finish = resolveDiverged
    resolveDiverged = undefined
    diverged.value = undefined
    finish?.(mode)
  }

  function cancelDiverged(): void {
    const finish = resolveDiverged
    resolveDiverged = undefined
    diverged.value = undefined
    finish?.(undefined)
  }

  /**
   * Nahtstelle für `useGitSyncStore().setDivergedHandler`: fragt nach „Mergen“,
   * „Rebasen“ oder „Abbrechen“. Auch der neue Versuch prüft die Belegung.
   */
  async function handleDiverged(): Promise<boolean> {
    const choice = await askDiverged()
    if (!choice) return false
    const result = await sync.pullMode(choice)
    if (result.ok) return true
    // Konflikt übernimmt die Konflikt-Ansicht direkt; Abbruch braucht keinen Fehler.
    if (result.reason !== 'conflict' && result.reason !== 'cancelled') {
      sync.failure = { action: { kind: 'pull', mode: choice }, reason: result.reason, gitMessage: result.gitMessage }
    }
    return false
  }

  /** Bricht Merge oder Rebase nach destruktiver Rückfrage (inkl. laufender Sessions, I4) ab. */
  async function abort(operation: OpenOperation, openConflicts: number): Promise<boolean> {
    if (busy.value) return false
    failure.value = undefined
    const action = { kind: 'abort', operation } as const
    const sessions = await actions.preflight(action)
    if (!sessions) return false
    const texts = m().gitConflicts.abortConfirm
    const confirmed = await dialogs.confirm({
      title: texts.title(operation),
      body: abortConfirmBody(operation, openConflicts, sessions),
      action: texts.action(operation),
      destructive: true,
      name: 'git-abort-operation'
    })
    if (!confirmed) return false
    const result = await actions.run(action)
    void working.load()
    void history.load()
    if (!result.ok) {
      failure.value = { step: 'abort', reason: result.reason, gitMessage: result.gitMessage }
      return false
    }
    return true
  }

  /** Setzt Merge oder Rebase fort, sobald alle Konflikte gelöst sind (inkl. Session-Guard, I4, I9). */
  async function continueOperation(operation: OpenOperation, openConflicts: number): Promise<boolean> {
    if (!canContinueOperation(openConflicts, busy.value)) return false
    failure.value = undefined
    const action = { kind: 'continue', operation } as const
    if (!(await actions.preflight(action))) return false
    const result = await actions.run(action)
    void working.load()
    void history.load()
    void sync.loadSyncInfo()
    if (!result.ok) {
      if (result.reason !== 'conflict' && result.reason !== 'cancelled') {
        failure.value = { step: 'continue', reason: result.reason, gitMessage: result.gitMessage }
      }
      return false
    }
    return true
  }

  /** Startet eine neue Claude-Session im Hauptordner mit Auftrag und allen Konfliktdateien (I9). */
  async function solveWithClaude(operation: OpenOperation, state: WorkingState): Promise<boolean> {
    if (busy.value) return false
    const request = claudeConflictRequest(operation, conflictPaths(state.changes), state.branch, state.upstream)
    if (!request) return false
    await newSession.startNewSession(request)
    return true
  }

  function clear(): void {
    cancelDiverged()
    failure.value = undefined
  }

  return {
    diverged,
    failure,
    busy,
    handleDiverged,
    chooseDiverged,
    cancelDiverged,
    abort,
    continueOperation,
    solveWithClaude,
    clear
  }
})
