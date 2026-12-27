import type { WorktreeDiffTarget } from '../../../shared/git/worktree-diff'
import { useViewOpenStore } from '../stores/view-open'
import { useShowAlone } from './use-show-alone'

/** Öffnet den Diff einer Datei über der Ansicht eines Worktrees oder der Vorschau, mit dem Fokus darin (worktree-management/30). */
export function useWorktreeDiff() {
  const viewOpen = useViewOpenStore()
  const { focus } = useShowAlone()
  return {
    async open(target: WorktreeDiffTarget): Promise<void> {
      if (await viewOpen.showOverlay({ kind: 'worktreeDiff', target })) await focus()
    }
  }
}
