import { defineStore } from 'pinia'
import { computed, reactive } from 'vue'
import { useEnvironmentStore } from './environment'
import { useViewStore } from './view'
import { checkoutPath } from '../work-contexts/checkouts'

/** Nur die Auswahl im Fenster. Das Starten einer Session ist nicht Teil dieser Daten. */
export const useStartTargetsStore = defineStore('start-targets', () => {
  const environment = useEnvironmentStore()
  const view = useViewStore()
  const selected = reactive(new Map<string, string>())
  const chosen = reactive(new Map<string, string>())
  const defaults = reactive(new Map<string, string>())
  const root = computed(() => environment.environment?.path)
  const preview = computed(() => {
    const shown = view.worktree
    return !root.value || !shown ? undefined : checkoutPath(shown.path, root.value)
  })
  const explicit = computed(() => (root.value ? chosen.get(root.value) : undefined))
  const fallback = computed(() => (root.value ? defaults.get(root.value) : undefined))
  function choose(path: string) {
    if (root.value) chosen.set(root.value, path)
  }
  function remember(path?: string) {
    if (!root.value) return
    if (path) defaults.set(root.value, path)
    else defaults.delete(root.value)
  }
  return { preview, explicit, fallback, choose, remember, selected }
})
