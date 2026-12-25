/** Die Listen der Ribbon-Bereiche der Erweiterungen in der Seitenleiste (`SidePanel.vue`, erweiterungen/18). */
import { shallowReactive, watch } from 'vue'
import type { ListSearch } from '../frame/sidebar-heading-actions'

/**
 * Was eine Liste bietet: `focusList()` (erweiterungen/18), mit „+“ in der Kopfzeile auch `showAddMenu(opener)` und
 * `addMenu` (erweiterungen/30), mit Lupe `search`, und mit eigenem Weg zur Übersicht `overviewLink` (whiteboards/08).
 */
interface PluginList {
  focusList?: () => void
  showAddMenu?: (opener: HTMLElement) => void
  addMenu?: { open: boolean; id: string }
  search?: ListSearch
  overviewLink?: { back: boolean; open(): Promise<void> }
}

/** `shown`: der Bereich, den die Seitenleiste zeigt. */
export function usePluginLists(shown: () => string) {
  /** Reaktiv, weil die Kopfzeile sie liest; gesetzt nur, wenn sich die Liste ändert. */
  const lists = shallowReactive(new Map<string, PluginList>())
  /** Ein Klick aufs „+“, bevor die Liste geladen war; er gilt, solange ihr Bereich vorn steht. */
  let waiting: { area: string; opener: HTMLElement } | undefined
  watch(shown, () => (waiting = undefined), { flush: 'sync' })

  const keepList = (area: string) => (found: unknown) => {
    if (!found) return void lists.delete(area)
    if (lists.get(area) === found) return
    const list = found as PluginList
    lists.set(area, list)
    if (waiting?.area !== area) return
    const { opener } = waiting
    waiting = undefined
    list.showAddMenu?.(opener)
  }

  function addIn(area: string, opener: HTMLElement): void {
    const list = lists.get(area)
    if (list) list.showAddMenu?.(opener)
    else waiting = { area, opener }
  }

  return { lists, keepList, addIn }
}
