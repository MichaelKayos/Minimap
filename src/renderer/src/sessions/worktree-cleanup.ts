/**
 * Was die Rückfragen „Aufräumen“ und „Eintrag entfernen …“ nennen
 * (worktree-management/11, Q18, Q25, Q30; worktree-management/18, Q38). Reine Funktionen.
 */
import { listed } from '../../../shared/explorer-delete'
import { worktreeName } from '../../../shared/git/worktrees'
import type { Messages } from '../../../shared/i18n'
import { sessionHold } from '../../../shared/git/worktree-holds'
import type { Session } from '../../../shared/session'
import { titleOf } from './status'

/** So viele ignorierte Dateien stehen in der Rückfrage; den Rest nennt eine Zahl. */
const IGNORED_SHOWN = 8

/**
 * Die Sessions, die sich nach dem Aufräumen nicht mehr fortsetzen lassen
 * (Q18): alle im Worktree, auch archivierte, mit ihrem Titel.
 */
export function lostSessions(sessions: readonly Session[] | undefined, path: string): string[] {
  return (sessions ?? []).filter((session) => session.worktree === path).map((session) => titleOf(session))
}

/** Die ersten ignorierten Dateien und wie viele danach noch kommen. */
export function ignoredPreview(ignored: readonly string[]): { shown: string[]; more: number } {
  return listed(ignored, IGNORED_SHOWN)
}

/** Die Branches, die beim Entfernen verwaister Einträge bleiben (Q30), ohne Einträge ohne Branch, jeder einmal. */
export function keptBranches(entries: readonly { branch: string | null }[]): string[] {
  return [...new Set(entries.flatMap(({ branch }) => (branch ? [branch] : [])))]
}

/**
 * Die freien Sessions im Worktree `path`, die Minimap vor dem Aufräumen beendet
 * (worktree-management/18, Q38): „Wird beendet“ in der Rückfrage. Ihre IDs
 * gehen mit der Bestätigung an den Hauptprozess; nur sie beendet er.
 */
export function endingSessions(sessions: readonly Session[], path: string): Session[] {
  return sessions.filter((session) => session.worktree === path && sessionHold(session) === 'ending')
}

/**
 * Was der Knopf der Rückfrage nach einem Grund tut (worktree-management/18):
 * `confirm` noch nichts versucht, `retry` nach dem Zeitlimit erneut versuchen,
 * `delete-branch` nach `branch-kept` zu „Branch löschen …“ (nur beim
 * Aufräumen, nicht wenn der Branch bleiben soll), `none` sonst: Der Grund steht
 * da, ein neuer Versuch geht erst nach neuem Öffnen.
 */
export function nextStep(
  reason: string | undefined,
  keepsBranch: boolean,
  branch: string | null | undefined
): 'confirm' | 'retry' | 'delete-branch' | 'none' {
  if (reason === undefined) return 'confirm'
  if (reason === 'timeout') return 'retry'
  return reason === 'branch-kept' && !keepsBranch && branch ? 'delete-branch' : 'none'
}

/** Was die Rückfrage gerade fragt: aufräumen, nur den Ordner entfernen oder den Branch löschen. */
interface CleanUpQuestion {
  path: string
  branch: string | null | undefined
  keepsBranch: boolean
  /** Nach `branch-kept` und „Branch löschen …“ (worktree-management/18). */
  deletingBranch: boolean
  step: ReturnType<typeof nextStep>
}

/**
 * Titel, Knopf und Angaben der Rückfrage: Ordner und Branch, beim Löschen des Branches nur der
 * Branch. Der Knopf heißt nach dem Zeitlimit „Erneut versuchen“, nach `branch-kept`
 * „Branch löschen …“.
 */
export function cleanUpHeading(question: CleanUpQuestion, list: Messages['sidebar']['worktreeList']) {
  const { path, branch } = question
  if (question.deletingBranch) {
    const words = list.deleteBranchDialog
    return {
      title: words.title(branch ?? ''),
      confirm: words.confirm,
      facts: [{ label: words.branch, value: branch ?? '' }]
    }
  }
  const words = question.keepsBranch ? list.removeWorktreeDialog : list.cleanUpDialog
  const folder = { label: words.folder, value: path }
  const confirm = question.step === 'retry' ? words.retry : words.confirm
  return {
    title: words.title(worktreeName(path)),
    confirm: question.step === 'delete-branch' ? list.cleanUpDialog.deleteBranch : confirm,
    facts: branch ? [folder, { label: words.branch, value: branch }] : [folder]
  }
}
