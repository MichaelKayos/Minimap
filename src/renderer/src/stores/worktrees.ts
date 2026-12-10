import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../app/api'
import type { WorktreeView } from '../../../shared/git/worktrees'

/**
 * Die Worktrees der Umgebung dieses Fensters (worktree-management/08): Branch
 * und Zustand für die Kopfzeile. Die Umgebung beobachtet sie, solange das
 * Fenster offen ist (`EnvironmentView.vue`); erst damit gehören Sessions in
 * Worktrees neben dem Ordner zur Umgebung.
 */
export const useWorktreesStore = defineStore('worktrees', () => {
  /** Leer ohne nutzbares Git: Dann ist alles wie ohne Worktrees. */
  const worktrees = ref<WorktreeView[]>([])
  let following = false

  /** Beginnt zu beobachten, einmal je Fenster. */
  function follow(): void {
    if (following) return
    following = true
    api.git.onWorktrees((now) => (worktrees.value = now))
    api.git.watchWorktrees()
  }

  return { worktrees, follow }
})
