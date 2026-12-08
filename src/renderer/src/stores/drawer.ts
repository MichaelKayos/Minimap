import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'

/**
 * Die Seitenleiste als Schublade im schmalen Fenster (bis 760 px). Den Knopf
 * dafür trägt die Titelzeile (`TitleBar.vue`, in `App.vue`), die Schublade
 * selbst die Umgebung (`EnvironmentView.vue`): Hier treffen sich beide.
 */
export const useDrawerStore = defineStore('drawer', () => {
  /** Das Fenster ist schmal: Die Seitenleiste ist eine Schublade. */
  const narrow = ref(false)
  /** Die Schublade soll offen sein; zu sehen ist sie nur im schmalen Fenster. */
  const open = ref(false)
  const visible = computed(() => narrow.value && open.value)
  /** Der Knopf der Seitenleiste in der Titelzeile. */
  const toggleButton = shallowRef<HTMLElement | null>(null)

  /** Was der Knopf tut; die Umgebung meldet es an, weil sie den Fokus in den Baum setzt. */
  let toggleHandler: (() => unknown) | undefined

  function handleToggle(handler: () => unknown): () => void {
    toggleHandler = handler
    return () => {
      if (toggleHandler === handler) toggleHandler = undefined
    }
  }

  /** Der Knopf: öffnet die Schublade oder schließt sie. */
  function toggle(): void {
    toggleHandler?.()
  }

  /** Der Fokus kehrt nach dem Schließen der Schublade zum Knopf zurück. */
  function focusToggle(): void {
    toggleButton.value?.focus()
  }

  return { narrow, open, visible, toggleButton, handleToggle, toggle, focusToggle }
})
