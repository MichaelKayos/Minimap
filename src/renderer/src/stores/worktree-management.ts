/**
 * Die Verwaltung der Worktrees eines Fensters (worktree-management/09, 11, 17, 18), Teil der Kern-Erweiterung
 * Worktrees (erweiterungen/08): „Im Explorer öffnen“ und die Rückfragen Aufräumen, „Worktree entfernen …“,
 * „Branch löschen …“ und „Eintrag entfernen …“ über den Bereich `worktrees` des Vertrags. Liste, Start und
 * Zusammenführen der Worktrees bleiben im Store `worktrees` des Kerns.
 */
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../app/api'
import type { CleanUpReason, DeleteBranchReason, RemoveEntriesReason } from '../../../shared/git/worktree-cleanup'
import type { RemoveWorktreeReason } from '../../../shared/git/worktree-remove'
import { worktreeName } from '../../../shared/git/worktrees'
import type { SessionId } from '../../../shared/brands'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { useNoticesStore } from './notices'

/** Warum Git etwas nicht entfernte, mit seiner ersten Zeile, wenn es eine gab (worktree-management/17). */
interface GitRefusal<Reason extends string> {
  reason: Reason
  gitMessage?: string | undefined
}

export const useWorktreeManagementStore = defineStore('worktree-management', () => {
  const notices = useNoticesStore()

  /** „Im Explorer öffnen“: der Worktree oder, mit dem Pfad der Umgebung, der Hauptordner im Dateimanager. */
  async function openFolder(path: string): Promise<void> {
    try {
      const opened = await api.worktrees.openFolder({ path })
      if (!opened.ok) notices.showNotice(m().sidebar.worktreeList.openFailed)
    } catch (error) {
      reportError('Ordner eines Worktrees öffnen', error)
      notices.showNotice(m().sidebar.worktreeList.openFailed)
    }
  }

  /** Der Worktree, dessen Rückfrage „Aufräumen“ offen ist (worktree-management/11). */
  const cleaning = ref<string>()
  /** Die Rückfrage „Eintrag entfernen …“ ist offen. */
  const removingEntries = ref(false)

  /** „Aufräumen“ (Q17, Q25): erst die Rückfrage; Minimap fragt nie von selbst. */
  function cleanUp(path: string): void {
    cleaning.value = path
  }

  function closeCleanUp(): void {
    cleaning.value = undefined
  }

  /**
   * Nach der Rückfrage: die freien Sessions `end` beenden (Q38), Worktree und
   * Branch entfernen. `undefined`: erledigt, die Rückfrage schließt mit der
   * Meldung „<name> aufgeräumt“ (worktree-management/18); sonst der Grund für
   * die Rückfrage, mit Git's erster Zeile, wenn es verweigerte (worktree-management/17).
   */
  async function confirmCleanUp(
    path: string,
    end: readonly SessionId[] = []
  ): Promise<GitRefusal<CleanUpReason> | undefined> {
    return settle(
      (error) => reportError('Worktree aufräumen', error),
      () => api.worktrees.cleanUp({ path, end: [...end] }),
      () => finish(closeCleanUp, m().sidebar.worktreeList.cleanUpDialog.done(worktreeName(path)))
    )
  }

  /**
   * Fragt den Hauptprozess und schließt bei Erfolg mit `done`; sonst der Grund,
   * ein Fehler unterwegs als `git` (worktree-management/18).
   */
  async function settle<Reason extends string>(
    report: (error: unknown) => void,
    ask: () => Promise<{ ok: true } | ({ ok: false } & GitRefusal<Reason>)>,
    done: () => void
  ): Promise<GitRefusal<Reason | 'git'> | undefined> {
    try {
      const answer = await ask()
      if (!answer.ok) return answer
      done()
      return undefined
    } catch (error) {
      report(error)
      return { reason: 'git' }
    }
  }

  /** Schließt die Rückfrage und sagt, was geschah (worktree-management/18). */
  function finish(close: () => void, notice: string): void {
    close()
    notices.showNotice(notice)
  }

  /**
   * „Branch löschen …“ nach `branch-kept` (worktree-management/18): nur `branch -d`.
   * `undefined`: gelöscht, das Aufräumen ist fertig, die Rückfrage schließt mit
   * „<name> aufgeräumt“; sonst der Grund, mit Git's erster Zeile.
   */
  async function deleteKeptBranch(path: string, branch: string): Promise<GitRefusal<DeleteBranchReason> | undefined> {
    return settle(
      (error) => reportError('Branch nach dem Aufräumen löschen', error),
      () => api.worktrees.deleteKeptBranch({ branch }),
      () => finish(closeCleanUp, m().sidebar.worktreeList.cleanUpDialog.done(worktreeName(path)))
    )
  }

  /** Der Worktree, dessen Rückfrage „Worktree entfernen …“ offen ist (worktree-management/17). */
  const removingWorktree = ref<string>()

  /** „Worktree entfernen …“ (Q36): erst die Rückfrage; der Branch bleibt. */
  function removeWorktree(path: string): void {
    removingWorktree.value = path
  }

  function closeRemoveWorktree(): void {
    removingWorktree.value = undefined
  }

  /** Nach der Rückfrage: nur den Ordner entfernen. `undefined`: erledigt, „<name> entfernt“; sonst der Grund (wie `confirmCleanUp`). */
  async function confirmRemoveWorktree(
    path: string,
    end: readonly SessionId[] = []
  ): Promise<GitRefusal<RemoveWorktreeReason> | undefined> {
    return settle(
      (error) => reportError('Worktree entfernen', error),
      () => api.worktrees.removeWorktree({ path, end: [...end] }),
      () => finish(closeRemoveWorktree, m().sidebar.worktreeList.removeWorktreeDialog.done(worktreeName(path)))
    )
  }

  /** „Eintrag entfernen …“ bei „fehlt“ (Q30): Die Rückfrage nennt alle verwaisten Einträge, nicht nur diesen. */
  function removeEntry(_path: string): void {
    removingEntries.value = true
  }

  function closeRemoveEntries(): void {
    removingEntries.value = false
  }

  /** Nach der Rückfrage: genau die genannten Einträge entfernen; sonst der Grund für die Rückfrage. */
  async function confirmRemoveEntries(paths: string[]): Promise<RemoveEntriesReason | undefined> {
    try {
      const done = await api.worktrees.removeEntries({ paths })
      if (done.ok) closeRemoveEntries()
      return done.ok ? undefined : done.reason
    } catch (error) {
      reportError('Verwaiste Worktree-Einträge entfernen', error)
      return 'git'
    }
  }

  return {
    openFolder,
    cleanUp,
    cleaning,
    closeCleanUp,
    confirmCleanUp,
    deleteKeptBranch,
    removingWorktree,
    removeWorktree,
    closeRemoveWorktree,
    confirmRemoveWorktree,
    removeEntry,
    removingEntries,
    closeRemoveEntries,
    confirmRemoveEntries
  }
})
