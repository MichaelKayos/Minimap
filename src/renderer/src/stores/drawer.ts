import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/**
 * Die Seitenleiste als Schublade im schmalen Fenster (bis 760 px). Den Knopf
 * dafür trägt die Titelzeile (`TitleBar.vue`, in `App.vue`), die Schublade
 * selbst die Umgebung (`composables/use-sidebar-drawer.ts`): Hier treffen sich beide.
 */
export const useDrawerStore = defineStore('drawer', () => {
  /** Das Fenster ist schmal: Die Seitenleiste ist eine Schublade. */
  const narrow = ref(false)
  /** Die Schublade soll offen sein; zu sehen ist sie nur im schmalen Fenster. */
  const open = ref(false)
  const visible = computed(() => narrow.value && open.value)
  const rightColumnOpen = ref(false)
  const rightDrawerOpen = ref(false)
  const rightDrawerVisible = computed(() => narrow.value && rightDrawerOpen.value)
  const rightExpanded = computed(() => (narrow.value ? rightDrawerVisible.value : rightColumnOpen.value))
  /**
   * Die Marke: Nach dem Schließen soll der Fokus in den Arbeitsbereich (Terminal, Vorschau
   * oder Raster). Die Umgebung löst sie ein (`use-sidebar-drawer.ts`), sie hält das DOM.
   */
  const focusWorkspace = ref(false)
  /** Was der Knopf tut; die Umgebung meldet es an, weil sie den Fokus in den Baum setzt. */
  let toggleHandler: (() => unknown) | undefined
  /** Setzt den Fokus auf den Knopf; die Titelzeile meldet es an, sie hält den Knopf. */
  let focusHandler: (() => void) | undefined
  let rightFocusHandler: (() => void) | undefined

  function handleToggle(handler: () => unknown): () => void {
    toggleHandler = handler
    return () => {
      if (toggleHandler === handler) toggleHandler = undefined
    }
  }

  function handleFocus(handler: () => void): () => void {
    focusHandler = handler
    return () => {
      if (focusHandler === handler) focusHandler = undefined
    }
  }

  /** Der Knopf: öffnet die Schublade oder schließt sie. */
  function toggle(): void {
    toggleHandler?.()
  }

  /** Schließt die offene Schublade; mit `focusWorkspace` geht der Fokus danach in den Arbeitsbereich. */
  function close(options: { focusWorkspace?: boolean } = {}): void {
    if (!visible.value) return
    open.value = false
    if (options.focusWorkspace) focusWorkspace.value = true
  }

  /** Der Fokus kehrt nach dem Schließen der Schublade zum Knopf zurück. */
  function focusToggle(): void {
    focusHandler?.()
  }

  function handleRightFocus(handler: () => void): () => void {
    rightFocusHandler = handler
    return () => {
      if (rightFocusHandler === handler) rightFocusHandler = undefined
    }
  }

  function toggleRight(): void {
    if (narrow.value) {
      if (!visible.value) rightDrawerOpen.value = !rightDrawerOpen.value
      return
    }
    rightColumnOpen.value = !rightColumnOpen.value
  }

  function revealRight(): void {
    if (narrow.value) {
      open.value = false
      rightDrawerOpen.value = true
    } else rightColumnOpen.value = true
  }

  function closeRightDrawer(restoreFocus = false): void {
    if (!rightDrawerOpen.value) return
    rightDrawerOpen.value = false
    if (restoreFocus) rightFocusHandler?.()
  }

  return {
    narrow,
    open,
    visible,
    focusWorkspace,
    close,
    handleToggle,
    handleFocus,
    toggle,
    focusToggle,
    rightDrawerVisible,
    rightExpanded,
    toggleRight,
    revealRight,
    closeRightDrawer,
    handleRightFocus
  }
})
