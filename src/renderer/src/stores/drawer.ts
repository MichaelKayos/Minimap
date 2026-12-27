import { useDocumentFocusStore } from './document-focus'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { callbackSlot } from '../util/callback-slot'

/** Wer die Schublade geöffnet hat: der Knopf der Titelzeile oder das Ribbon (app-rahmen/68). */
export type DrawerOpener = 'toggle' | 'ribbon'

/**
 * Die Seitenleiste als Schublade im schmalen Fenster (bis 760 px). Den Knopf
 * dafür trägt die Titelzeile (`TitleBar.vue`, in `App.vue`), die Schublade
 * selbst die Umgebung (`composables/use-sidebar-drawer.ts`): Hier treffen sich beide.
 */
export const useDrawerStore = defineStore('drawer', () => {
  /** Das Fenster ist schmal: Die Seitenleiste ist eine Schublade. */
  const narrow = ref(false)
  const focus = useDocumentFocusStore()
  /** Die Schublade soll offen sein; zu sehen ist sie nur im schmalen Fenster. */
  const open = ref(false)
  const visible = computed(() => narrow.value && open.value)
  /** Dorthin kehrt der Fokus zurück, wenn Escape oder der Hintergrund die Schublade schließt. */
  const opener = ref<DrawerOpener>('toggle')
  const rightColumnOpen = ref(false)
  const rightContent = ref<'standard' | 'git'>('standard')
  const rightDrawerOpen = ref(false)
  const rightExpanded = computed(
    () =>
      !focus.active && (rightContent.value === 'git' || (narrow.value ? rightDrawerOpen.value : rightColumnOpen.value))
  )
  const rightDrawerVisible = computed(() => narrow.value && rightExpanded.value)
  /** Die rechte Leiste hält einen Entwurf (M15, D53); die Umgebung meldet es (`use-right-draft.ts`). */
  const rightDraft = ref(false)
  /**
   * Die Marke: Nach dem Schließen soll der Fokus in den Arbeitsbereich (Terminal, Vorschau
   * oder Raster). Die Umgebung löst sie ein (`use-sidebar-drawer.ts`), sie hält das DOM.
   */
  const focusWorkspace = ref(false)
  /** Was der Knopf tut; die Umgebung meldet es an, weil sie den Fokus in den Baum setzt. */
  const toggleHandler = callbackSlot<() => unknown>()
  /** Setzt den Fokus auf den Knopf; die Titelzeile meldet es an, sie hält den Knopf. */
  const focusHandler = callbackSlot<() => void>()
  /** Setzt den Fokus auf den gewählten Bereich; das Ribbon meldet es an (app-rahmen/68). */
  const ribbonFocusHandler = callbackSlot<() => void>()
  const rightFocusHandler = callbackSlot<() => void>()

  /** Der Knopf: öffnet die Schublade oder schließt sie. */
  function toggle(): void {
    toggleHandler.call()
  }

  /** Öffnet die Schublade und merkt, wer sie geöffnet hat. */
  function show(from: DrawerOpener): void {
    opener.value = from
    open.value = true
  }

  /** Solange `keepOpen` läuft, schließt `close` nicht. */
  let held = false

  /** Schließt die offene Schublade; mit `focusWorkspace` geht der Fokus danach in den Arbeitsbereich. */
  function close(options: { focusWorkspace?: boolean } = {}): void {
    if (!visible.value || held) return
    open.value = false
    if (options.focusWorkspace) focusWorkspace.value = true
  }

  /**
   * Führt `run` aus, ohne dass eine Aktion darin die Schublade schließt: Ein Bereich aus dem
   * Ribbon zeigt seine Übersicht und lässt die Schublade offen (app-rahmen/68), statt sie im
   * selben Zug zu schließen, den Fokus in den Arbeitsbereich zu schicken und wieder zu öffnen.
   */
  async function keepOpen<T>(run: () => Promise<T>): Promise<T> {
    held = true
    try {
      return await run()
    } finally {
      held = false
    }
  }

  /** Der Fokus kehrt nach dem Schließen der Schublade zum Knopf zurück. */
  function focusToggle(): void {
    focusHandler.call()
  }

  /**
   * Der Fokus kehrt nach dem Schließen dorthin zurück, wo die Schublade geöffnet wurde:
   * an den gewählten Bereich im Ribbon oder, sonst und ohne Ribbon, an den Knopf.
   */
  function focusOpener(): void {
    if (opener.value === 'ribbon' && ribbonFocusHandler.present()) ribbonFocusHandler.call()
    else focusToggle()
  }

  /** Git belegt denselben Platz. Die bisherige Session oder Studio-Auswahl bleibt erhalten. */
  function showGit(): void {
    focus.exit(false)
    open.value = false
    rightContent.value = 'git'
  }
  function dismissGit(): void {
    if (rightContent.value !== 'git') return
    rightContent.value = 'standard'
    if (narrow.value && !rightDrawerVisible.value) rightFocusHandler.call()
  }
  function toggleRight(): void {
    if (focus.exit(false) && rightExpanded.value) return
    if (rightContent.value === 'git') {
      rightContent.value = 'standard'
      if (narrow.value) rightDrawerOpen.value = false
      else rightColumnOpen.value = false
      return
    }
    if (narrow.value) {
      if (!visible.value) rightDrawerOpen.value = !rightDrawerOpen.value
      return
    }
    rightColumnOpen.value = !rightColumnOpen.value
  }

  function revealRight(): void {
    rightContent.value = 'standard'
    expandRight()
  }
  function expandRight(): void {
    focus.exit(false)
    if (narrow.value) {
      open.value = false
      rightDrawerOpen.value = true
    } else rightColumnOpen.value = true
  }

  function closeRightDrawer(restoreFocus = false): void {
    if (!rightDrawerOpen.value && !rightDrawerVisible.value) return
    rightDrawerOpen.value = false
    if (narrow.value) rightContent.value = 'standard'
    if (restoreFocus) rightFocusHandler.call()
  }

  return {
    narrow,
    open,
    visible,
    focusWorkspace,
    opener,
    close,
    keepOpen,
    show,
    handleToggle: toggleHandler.register,
    handleFocus: focusHandler.register,
    handleRibbonFocus: ribbonFocusHandler.register,
    toggle,
    focusToggle,
    rightContent,
    showGit,
    dismissGit,
    focusOpener,
    rightDrawerVisible,
    rightExpanded,
    rightDraft,
    toggleRight,
    revealRight,
    closeRightDrawer,
    handleRightFocus: rightFocusHandler.register
  }
})
