import { onBeforeUnmount, onMounted, type ShallowRef } from 'vue'
import { focusNextEntry } from '../menus/roving-focus'

/**
 * Ein Tabstopp für alle Schaltflächen einer Liste (Q54): Tab springt zur nächsten Handlung
 * nach der Liste, Pfeile, Pos1 und Ende wandern innerhalb. Die Schaltflächen gehören zu
 * Kindkomponenten, deshalb folgt der Tabindex Änderungen im DOM.
 */
export function useRovingButtons(root: Readonly<ShallowRef<HTMLElement | null>>, selector: string) {
  let active: HTMLElement | undefined
  let observer: MutationObserver | undefined
  const all = () => [...(root.value?.querySelectorAll<HTMLButtonElement>(selector) ?? [])]
  const enabled = () => all().filter((button) => !button.disabled)
  function sync() {
    const buttons = all()
    const list = enabled()
    // Ein während seiner Handlung gesperrter Knopf bleibt der aktive: Ein Tabindex-Wechsel nähme ihm den Fokus.
    if (!active || !buttons.includes(active as HTMLButtonElement)) active = list[0]
    const stop = active && list.includes(active as HTMLButtonElement) ? active : list[0]
    for (const button of buttons) {
      const index = button === active || button === stop ? 0 : -1
      if (button.tabIndex !== index) button.tabIndex = index
    }
  }
  function focusin(event: FocusEvent) {
    const target = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(selector) : null
    if (!target || target === active) return
    active = target
    sync()
  }
  function keydown(event: KeyboardEvent) {
    if (!(event.target instanceof HTMLElement) || !event.target.matches(selector)) return
    focusNextEntry(event, enabled(), event.target)
  }
  onMounted(() => {
    sync()
    if (!root.value) return
    observer = new MutationObserver(sync)
    observer.observe(root.value, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] })
  })
  onBeforeUnmount(() => observer?.disconnect())
  return { focusin, keydown }
}
