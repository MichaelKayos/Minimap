import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import { api } from '../app/api'
import { checkoutPath, currentCheckout, sessionFolder } from '../work-contexts/checkouts'
import { useEnvironmentStore } from './environment'
import { useViewStore } from './view'
import { useWorktreesStore } from './worktrees'

/**
 * Vorschau, aktuelle Arbeitskopie und Schreibziel getrennt (M15, Ticket 75; D46, D51). Die Vorschau
 * ist der Worktree, den der Hauptbereich zeigt (`view.worktree`); sie wechselt mit jeder Navigation
 * und ändert sonst nichts. Die aktuelle Arbeitskopie gilt je Umgebung dieses Fensters und wechselt
 * nur mit `choose` („Als Arbeitskopie wählen“); ohne Wahl ist es der Hauptordner. Das Schreibziel
 * einer Session ist ihr Arbeitsordner und steht ab dem Start fest. Keiner der drei sendet Kontext,
 * bewegt einen Prozess oder ändert Git; Ticket 58 nimmt die aktuelle Arbeitskopie als Vorschlag.
 */
export const useCheckoutSelectionStore = defineStore('checkout-selection', () => {
  const environment = useEnvironmentStore()
  const view = useViewStore()
  const worktrees = useWorktreesStore()
  const platform = pathPlatformFor(api.host.id)
  /** Je Umgebung die gewählte Arbeitskopie; ein Projektwechsel behält die Wahl der anderen. */
  const chosen = ref<Record<string, string>>({})
  const root = computed(() => environment.environment?.path)

  /** Die aktuelle Arbeitskopie dieses Fensters; ohne Wahl oder ohne den gewählten Ordner der Hauptordner. */
  const current = computed(() =>
    root.value === undefined
      ? undefined
      : currentCheckout(chosen.value[root.value], root.value, worktrees.worktrees, platform)
  )
  /** Die Arbeitskopie, die der Hauptbereich zeigt; ohne Worktree-Ansicht keine. */
  const preview = computed(() => {
    const shown = view.worktree
    return root.value === undefined || !shown ? undefined : checkoutPath(shown.path, root.value)
  })

  /** Ob `path` die aktuelle Arbeitskopie ist. */
  const isCurrent = (path: string): boolean => current.value !== undefined && sameFolder(path, current.value, platform)

  /** Die einzige Stelle, die die aktuelle Arbeitskopie wechselt: eine ausdrückliche Wahl. */
  function choose(path: string): void {
    if (root.value === undefined) return
    chosen.value = { ...chosen.value, [root.value]: path }
  }

  /** Was am Eingabefeld einer Session steht: ihr Ziel und, wenn abweichend, die aktuelle Arbeitskopie. */
  const folderOf = (cwd: string) => {
    const roots = [...worktrees.worktrees.map((one) => one.path), ...(root.value === undefined ? [] : [root.value])]
    return sessionFolder(cwd, current.value, roots, platform)
  }

  return { current, preview, isCurrent, choose, folderOf }
})
