/** Der Stand des Datei-Baums: was aufgeklappt ist und was darin liegt. */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, triggerRef, watch } from 'vue'
import { childPath, sortEntries, type ExplorerEntry, type ExplorerListing } from '../../../shared/explorer'
import { api } from '../app/api'
import { currentLocale } from '../composables/use-i18n'

/** So lange wartet der Baum höchstens darauf, eine Datei zeigen zu können. */
const REVEAL_MS = 10_000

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
  /** Ein Hinweis unter einem aufgeklappten Ordner: nicht lesbar oder leer. */
  | { kind: 'note'; note: 'unreadable' | 'empty'; path: string; depth: number }

export const useExplorerStore = defineStore('explorer', () => {
  /** Bleibt auch unter einem zugeklappten Ordner erhalten, wie in VS Code. */
  const expanded = ref(new Set<string>())
  const listings = shallowRef(new Map<string, ExplorerListing>())

  /** Diese Datei soll der Baum noch sichtbar scrollen. */
  const revealPath = ref<string>()
  let revealTimer: ReturnType<typeof setTimeout> | undefined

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
        rows.push({ kind: 'note', note: 'unreadable', path: folder, depth })
        return
      }
      if (!listing.entries.length) rows.push({ kind: 'note', note: 'empty', path: folder, depth })
      for (const entry of sortEntries(listing.entries, currentLocale())) {
        const path = childPath(folder, entry.name)
        const expandable =
          entry.kind === 'folder' && (entry.link === undefined || entry.link === 'inside')
        const open = expandable && expanded.value.has(path)
        rows.push({ ...entry, path, depth, expandable, expanded: open })
        if (open) addFolder(path, depth + 1)
      }
    }
    addFolder('', 0)
    const complete = folders.every((folder) => listings.value.has(folder))
    return { rows, folders, complete }
  })

  /** Klappt die Ordner über der Datei auf. Danach scrollt der Baum zu ihr. */
  function reveal(path: string): void {
    for (let end = path.indexOf('/'); end >= 0; end = path.indexOf('/', end + 1)) {
      expanded.value.add(path.slice(0, end))
    }
    revealPath.value = path
    // Viel später spränge der Baum unerwartet, etwa wenn die Datei erst nach
    // dem Löschen neu entsteht.
    clearTimeout(revealTimer)
    revealTimer = setTimeout(endReveal, REVEAL_MS)
  }

  /** Erledigt, oder der Nutzer will inzwischen etwas anderes sehen. */
  function endReveal(): void {
    clearTimeout(revealTimer)
    revealPath.value = undefined
  }

  function toggle(path: string): void {
    endReveal()
    if (!expanded.value.delete(path)) expanded.value.add(path)
  }

  function collapseAll(): void {
    endReveal()
    expanded.value.clear()
  }

  const following = ref(false)
  // Das Beobachten gehört dem Store, nicht der Komponente, die `follow()` ruft:
  // Es entsteht beim Aufbau des Stores und endet mit ihm. Ein erneutes Einhängen
  // der Komponente ändert nichts daran. Als ein Text, damit nur eine andere
  // Auswahl zählt, nicht jede neue Liste. Das Nullzeichen kommt in keinem Namen vor.
  watch(
    () => (following.value ? tree.value.folders.join('\0') : undefined),
    (key) => {
      if (key === undefined) return
      const folders = [...tree.value.folders]
      // Was nicht mehr beobachtet wird, veraltet.
      const shown = new Set(folders)
      for (const folder of listings.value.keys()) {
        if (!shown.has(folder)) listings.value.delete(folder)
      }
      api.explorer.showFolders(folders)
    },
    { immediate: true }
  )

  /** Beginnt, die gezeigten Ordner zu lesen und zu beobachten. */
  function follow(): void {
    if (following.value) return
    following.value = true
    // Der Inhalt kommt nur als Ereignis, ohne Anfrage dazu; darum ohne `followValue`.
    api.explorer.onListing((listing) => {
      // Der Ordner kann inzwischen zugeklappt sein.
      if (!tree.value.folders.includes(listing.folder)) return
      // Ein älterer Stand des Ordners, der nach einem neueren ankommt, ändert nichts (technik/149).
      const known = listings.value.get(listing.folder)
      if (known && listing.revision <= known.revision) return
      listings.value.set(listing.folder, listing)
      triggerRef(listings)
    })
  }

  return {
    rows: computed(() => tree.value.rows),
    /** Alle gezeigten Ordner sind gelesen. Vorher rücken Zeilen noch nach unten. */
    complete: computed(() => tree.value.complete),
    revealPath,
    reveal,
    endReveal,
    toggle,
    collapseAll,
    follow
  }
})
