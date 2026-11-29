/** Der Stand des Datei-Baums: was aufgeklappt ist und was darin liegt. */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, triggerRef, watch } from 'vue'
import { childPath, type ExplorerEntry, type ExplorerListing } from '../../../shared/explorer'

/** Eine Zeile des Baums. */
export type ExplorerRow =
  | (ExplorerEntry & {
      /** Relativ zur Umgebung. */
      path: string
      depth: number
      /** Nur Ordner, in die die App hineinsieht. */
      expandable: boolean
      expanded: boolean
    })
  /** Ein aufgeklappter Ordner, der sich nicht lesen ließ. */
  | { kind: 'unreadable'; path: string; depth: number }

export const useExplorerStore = defineStore('explorer', () => {
  /** Bleibt auch unter einem zugeklappten Ordner erhalten, wie in VS Code. */
  const expanded = ref(new Set<string>())
  const listings = shallowRef(new Map<string, ExplorerListing>())

  const tree = computed(() => {
    const rows: ExplorerRow[] = []
    /** Die Ordner, deren Inhalt der Baum zeigt. */
    const folders: string[] = []
    const addFolder = (folder: string, depth: number): void => {
      folders.push(folder)
      const listing = listings.value.get(folder)
      // Noch nicht da.
      if (!listing) return
      if (!listing.entries) {
        rows.push({ kind: 'unreadable', path: folder, depth })
        return
      }
      for (const entry of listing.entries) {
        const path = childPath(folder, entry.name)
        const expandable =
          entry.kind === 'folder' && (entry.link === undefined || entry.link === 'inside')
        const open = expandable && expanded.value.has(path)
        rows.push({ ...entry, path, depth, expandable, expanded: open })
        if (open) addFolder(path, depth + 1)
      }
    }
    addFolder('', 0)
    return { rows, folders }
  })

  function toggle(path: string): void {
    if (!expanded.value.delete(path)) expanded.value.add(path)
  }

  function collapseAll(): void {
    expanded.value.clear()
  }

  let following = false
  /** Beginnt, die gezeigten Ordner zu lesen und zu beobachten. */
  function follow(): void {
    if (following) return
    following = true
    window.minimap.onExplorerListing((listing) => {
      // Der Ordner kann inzwischen zugeklappt sein.
      if (!tree.value.folders.includes(listing.folder)) return
      listings.value.set(listing.folder, listing)
      triggerRef(listings)
    })
    // Als ein Text, damit nur eine andere Auswahl zählt, nicht jede neue Liste.
    // Das Nullzeichen kommt in keinem Namen vor.
    watch(
      () => tree.value.folders.join('\0'),
      () => {
        const folders = [...tree.value.folders]
        // Was nicht mehr beobachtet wird, veraltet.
        const shown = new Set(folders)
        for (const folder of listings.value.keys()) {
          if (!shown.has(folder)) listings.value.delete(folder)
        }
        window.minimap.showExplorerFolders(folders)
      },
      { immediate: true }
    )
  }

  return { rows: computed(() => tree.value.rows), toggle, collapseAll, follow }
})
