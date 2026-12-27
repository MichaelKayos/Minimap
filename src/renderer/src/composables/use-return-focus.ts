import { computed, nextTick, watch, type Ref } from 'vue'
import type { WorktreeDiffTarget } from '../../../shared/git/worktree-diff'
import { returningPath, returnRow, type ListedFile } from '../sessions/worktree-details'
import { useWorktreeFilesStore } from '../stores/worktree-files'

/** Eine Liste von Dateien (`.file-row`), wie `useReturnFocus` sie braucht. */
interface ReturnList {
  root: () => HTMLElement | null | undefined
  /** Die Ansicht ist verborgen, etwa hinter dem Diff. */
  hidden: () => boolean
  /** Ob der Diff aus dieser Liste kam. */
  owns: (target: WorktreeDiffTarget) => boolean
  /** Alle Dateien der Liste in der Folge ihrer Zeilen, auch die hinter `limit`. */
  rows: () => readonly ListedFile[]
  /** So viele Zeilen zeigt die Liste; steht die Datei dahinter, wächst sie. */
  limit: Ref<number>
  /** Wohin der Fokus geht, wenn die Datei nicht zu sehen ist: das erste, das ihn nimmt. */
  fallback: (root: HTMLElement) => (HTMLElement | null | undefined)[]
}

/**
 * Kommt man aus dem Diff einer Datei zurück zur Ansicht eines Worktrees, hat ihre
 * Zeile den Fokus (worktree-management/30), auch in einem aufgeklappten Commit (34).
 */
export function useReturnFocus({ root, hidden, owns, rows, limit, fallback }: ReturnList): void {
  const files = useWorktreeFilesStore()
  const returning = computed(() => returningPath(files.returnTo, hidden(), owns))

  async function focusFile(path: string): Promise<void> {
    const { index, limit: grown } = returnRow(rows(), path, limit.value)
    limit.value = grown
    await nextTick()
    const list = root()
    if (!list) return
    const row = index < 0 ? undefined : list.querySelectorAll('.file-row')[index]
    for (const element of [row?.querySelector('button'), ...fallback(list)])
      if (document.activeElement === document.body) element?.focus()
  }

  watch(
    returning,
    (path) => {
      if (path === undefined) return
      files.returnTo = undefined
      // Wer den Fokus schon woanders hat, behält ihn.
      if (document.activeElement === document.body) void focusFile(path)
    },
    { immediate: true, flush: 'post' }
  )
}
