import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { useDocumentFocusStore } from './document-focus'
import { useDrawerStore } from './drawer'
import { useEnvironmentStore } from './environment'
import { useSidebarStore } from './sidebar'
import { useViewStore } from './view'

/**
 * Die Gruppe Worktrees unter Arbeitsstände (M15, D46, Ticket 74; Clickdummy `treeList`): aufgeklappt
 * oder zu, je Fenster und nicht gemerkt. Sie beginnt aufgeklappt wie im Clickdummy; so öffnet auch
 * ein gemerktes `worktrees` sie offen. Steht ein Worktree im Hauptbereich, klappt sie auf, damit
 * seine Zeile als aktuelle sichtbar bleibt.
 */
export const useWorktreeGroupStore = defineStore('worktree-group', () => {
  const view = useViewStore()
  const open = ref(true)
  /** Die Zeile, die den Fokus bekommen soll (`null` der Hauptordner); die Gruppe nimmt den Wunsch an und löscht ihn. */
  const focusRequest = ref<{ path: string | null }>()

  watch(
    () => view.worktree,
    (shown) => {
      if (shown) open.value = true
    }
  )

  function toggle(): void {
    open.value = !open.value
  }

  /**
   * Die früheren Wege in den Bereich Worktrees (Gehe zu, Suchtreffer): wählt Arbeitsstände im
   * Ribbon dieser Umgebung und klappt die Gruppe auf.
   */
  function reveal(): void {
    const environment = useEnvironmentStore().environment
    if (environment) useSidebarStore().setArea(environment.path, 'workContexts')
    open.value = true
  }

  /**
   * Der Worktree-Chip im Kopf einer Session (früherer Direkteinstieg): wie „Gehe zu › Worktrees“
   * Arbeitsstände mit aufgeklappter Gruppe, die Seitenleiste oder Schublade offen und der Fokus auf
   * der Zeile dieses Worktrees (`WorktreeGroup.vue`).
   */
  function focusRow(path: string | null): void {
    reveal()
    useDocumentFocusStore().exit(false)
    const drawer = useDrawerStore()
    if (drawer.narrow) drawer.show('toggle')
    else useSidebarStore().setCollapsed(false)
    focusRequest.value = { path }
  }

  return { open, focusRequest, toggle, reveal, focusRow }
})
