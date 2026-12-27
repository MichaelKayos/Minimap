import { defineStore } from 'pinia'
import { nextTick, ref, shallowRef } from 'vue'
import { useOverlaysStore } from './overlays'

interface Anchor {
  origin: HTMLElement | undefined
  element: HTMLElement | undefined
  align: 'start' | 'end'
}

export const workspaceSwitcherId = 'workspace-switcher'

/** Eine Auswahl für Übersicht, Seitenleiste und Tastatur. */
export const useWorkspaceSwitcherStore = defineStore('workspaceSwitcher', () => {
  const anchor = shallowRef<Anchor>()
  const open = ref(false)
  const overlays = useOverlaysStore()

  function close(restoreFocus = false): void {
    open.value = false
    const origin = anchor.value?.origin
    anchor.value = undefined
    if (restoreFocus)
      void nextTick(() => {
        if (origin?.isConnected) origin.focus({ preventScroll: true })
      })
  }

  /**
   * Schließt nach dem Wechsel der Anordnung. Lag der Auslöser in einem Feld (Kürzel aus dem
   * Feld), bekommt er den Fokus nicht zurück: Er machte sein Feld aktiv, und es gilt das aktive
   * Feld der gewählten Anordnung. Ein Auslöser außerhalb der Felder bekommt ihn zurück.
   */
  function closeAfterSwitch(): void {
    close(!anchor.value?.origin?.closest('[data-pane]'))
  }

  function show(origin: HTMLElement | undefined, align: Anchor['align'], element = origin): void {
    if (overlays.has('dialog', 'search') || (anchor.value && !open.value)) return
    if (open.value) {
      close(true)
      return
    }
    anchor.value = { origin, element, align }
    open.value = true
  }

  const expanded = (align: Anchor['align']): boolean => open.value && anchor.value?.align === align

  return { anchor, open, expanded, show, close, closeAfterSwitch }
})
