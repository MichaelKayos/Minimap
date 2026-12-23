import { defineStore } from 'pinia'
import { useStartTargetsStore } from './start-targets'
import { computed } from 'vue'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import { api } from '../app/api'
import { currentCheckout, sessionFolder } from '../work-contexts/checkouts'
import { useEnvironmentStore } from './environment'

import { useWorktreesStore } from './worktrees'

/**
 * Vorschau, aktuelle Arbeitskopie und Schreibziel getrennt (M15, Ticket 75; D46, D51). Die Vorschau
 * ist der Worktree, den der Hauptbereich zeigt (`view.worktree`); sie wechselt mit jeder Navigation
 * und ändert sonst nichts. Die aktuelle Arbeitskopie gilt je Umgebung dieses Fensters und wechselt
 * nur mit `choose` („Als Arbeitskopie wählen“); ohne Wahl ist es die persönliche Kopie, sonst der Hauptordner. Das Schreibziel
 * einer Session ist ihr Arbeitsordner und steht ab dem Start fest. Keiner der drei sendet Kontext,
 * bewegt einen Prozess oder ändert Git; Ticket 58 nimmt die aktuelle Arbeitskopie als Vorschlag.
 */
export const useCheckoutSelectionStore = defineStore('checkout-selection', () => {
  const environment = useEnvironmentStore()
  const targets = useStartTargetsStore()
  const worktrees = useWorktreesStore()
  const platform = pathPlatformFor(api.host.id)
  const root = computed(() => environment.environment?.path)
  const current = computed(() => {
    if (!root.value) return
    if (!targets.explicit && targets.fallback) return targets.fallback
    return currentCheckout(targets.explicit, root.value, worktrees.worktrees, platform)
  })
  const preview = computed(() => targets.preview)
  const choose = (path: string) => targets.choose(path)
  /** Ob `path` die aktuelle Arbeitskopie ist. */
  const isCurrent = (path: string): boolean => current.value !== undefined && sameFolder(path, current.value, platform)

  /** Was am Eingabefeld einer Session steht: ihr Ziel und, wenn abweichend, die aktuelle Arbeitskopie. */
  const folderOf = (cwd: string) => {
    const roots = [...worktrees.worktrees.map((one) => one.path), ...(root.value === undefined ? [] : [root.value])]
    return sessionFolder(cwd, current.value, roots, platform)
  }

  return { current, preview, isCurrent, choose, folderOf }
})
