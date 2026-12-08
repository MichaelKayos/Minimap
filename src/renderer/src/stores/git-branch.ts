import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../app/api'

/**
 * Der Git-Branch der Umgebung dieses Fensters. Ein Beobachter für alle, die ihn
 * zeigen (Statusleiste und Umschalter der Titelzeile, app-rahmen/29): Der erste
 * meldet sich an, der letzte lässt los.
 */
export const useGitBranchStore = defineStore('git-branch', () => {
  /** Der Branch, solange die Umgebung zu einem Repo gehört. */
  const branch = ref<string | null>(null)
  let users = 0
  let stop: (() => void) | undefined

  /** Beginnt zu beobachten; gibt zurück, was wieder loslässt. */
  function watch(): () => void {
    if (users++ === 0) {
      stop = api.git.onBranch((now) => (branch.value = now))
      api.git.watchBranch()
    }
    let released = false
    return () => {
      if (released) return
      released = true
      if (--users === 0) {
        stop?.()
        stop = undefined
        branch.value = null
      }
    }
  }

  return { branch, watch }
})
