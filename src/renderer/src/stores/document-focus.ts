import { defineStore } from 'pinia'
import { computed, nextTick, ref, watch } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { activePaneElement } from '../frame/pane-element'
import { useViewStore } from './view'
import { useViewPanesStore } from './view-panes'

/** Eine vorübergehende Ansicht. Anordnung, Seitenleisten und laufende Terminals bleiben erhalten. */
export const useDocumentFocusStore = defineStore('document-focus', () => {
  const view = useViewStore()
  const viewPanes = useViewPanesStore()
  const pane = ref<PaneId>()
  let opener: HTMLElement | undefined
  let enlarged = false

  function enter(id: PaneId): void {
    if (pane.value !== undefined) return
    const focused = document.activeElement
    opener = focused instanceof HTMLElement && focused !== document.body ? focused : undefined
    enlarged = view.isSplit && viewPanes.maximized === undefined
    if (enlarged) viewPanes.toggleMaximized(id)
    pane.value = id
    if (!activePaneElement(id)?.contains(opener ?? null)) activePaneElement(id, true)?.focus({ preventScroll: true })
  }

  function exit(restoreFocus = true): boolean {
    const id = pane.value
    if (id === undefined) return false
    const target = opener
    pane.value = undefined
    opener = undefined
    if (enlarged && viewPanes.maximized === id) viewPanes.restore()
    if (restoreFocus)
      void nextTick(() => {
        if (view.activePane !== id) return
        const element = target?.isConnected ? target : activePaneElement(id, true)
        element?.focus({ preventScroll: true })
      })
    return true
  }

  // Navigation oder „Feld wiederherstellen“ über das App-Menü beendet auch den Fokusmodus.
  watch(
    () => [view.activePane, viewPanes.maximized, view.isSplit],
    () => {
      const id = pane.value
      if (id !== undefined && (view.activePane !== id || (view.isSplit && viewPanes.maximized !== id))) exit(false)
    }
  )

  return { pane: computed(() => pane.value), active: computed(() => pane.value !== undefined), enter, exit }
})
