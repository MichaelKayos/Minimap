/**
 * Sagt im Live-Bereich des Fensters (`announce`) an, wenn der Schritt des offenen
 * Worktrees wechselt (worktree-management/33, WCAG 4.1.3): „karte-12: Aufräumen“.
 * Still bleiben das erste Lesen, der Wechsel des Worktrees und derselbe Schritt,
 * der nur gesperrt oder wieder frei ist.
 */
import { watch } from 'vue'
import { worktreeName } from '../../../shared/git/worktrees'
import { settledStep, stepChange, type ShownStep } from '../sessions/worktree-list'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'
import { announce } from './use-announcer'
import { useMessages } from './use-i18n'
import { useWorktreeActions } from './use-worktree-actions'

/** `hidden`: Die Ansicht steht hinter einer Session oder Seite; dann wird nichts angesagt und nichts nachgeholt. */
export function useStepAnnouncer(shown: () => { path: string | null } | undefined, hidden: () => boolean): void {
  const t = useMessages()
  const store = useWorktreesStore()
  const workflow = useWorkflowStateStore()
  const { actionsOf } = useWorktreeActions()

  let last: ShownStep | undefined
  watch(
    () => {
      const path = shown()?.path
      const worktree = store.worktrees.find((one) => one.path === path)
      // Ein Worktree mit Ticket hat erst einen Schritt, wenn auch das Board gelesen ist.
      const boardRead = !!(workflow.snapshot && workflow.config)
      return { path, step: settledStep(worktree, boardRead, (one) => actionsOf(one).step) }
    },
    (now) => {
      const change = stepChange(last, now, hidden())
      last = change.last
      if (change.announce)
        announce(t.value.sidebar.worktreeList.stepChanged(worktreeName(change.announce.path), change.announce.label))
    },
    { immediate: true }
  )
}
