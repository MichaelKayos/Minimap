/** Der Stand des Datei-Baums: was aufgeklappt ist und was darin liegt. */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, triggerRef, watch } from 'vue'
import { childPath, sortEntries, type ExplorerEntry, type ExplorerListing } from '../../../shared/explorer'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { useDrawerStore } from './drawer'
import { useEnvironmentStore } from './environment'
import { useDocumentFocusStore } from './document-focus'
import { useSidebarStore } from './sidebar'
import { useViewStore } from './view'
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
        const expandable = entry.kind === 'folder' && (entry.link === undefined || entry.link === 'inside')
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
  function reveal(path: string, folder = false): void {
    if (folder && path) expanded.value.add(path)
    for (let end = path.indexOf('/'); end >= 0; end = path.indexOf('/', end + 1)) {
      expanded.value.add(path.slice(0, end))
    }
    revealPath.value = path
    // Viel später spränge der Baum unerwartet, etwa wenn die Datei erst nach
    // dem Löschen neu entsteht.
    clearTimeout(revealTimer)
    revealTimer = setTimeout(endReveal, REVEAL_MS)
  }

  /**
   * Auf ausdrücklichen Wunsch den Explorer einblenden und das Ziel zeigen. Schmal öffnet er die
   * Schublade wie der Knopf der Titelzeile, Esc gibt den Fokus dorthin (app-rahmen/68). Auf der
   * Seite Einstellungen stünde in der Seitenleiste deren Gliederung (Entscheidung 26): Er verlässt
   * sie wie ein Bereich ohne Übersicht aus dem Ribbon (Entscheidung 28).
   */
  function showEntry(path: string, folder = false): void {
    const environment = useEnvironmentStore().environment
    if (!environment) return
    useDocumentFocusStore().exit(false)
    const sidebar = useSidebarStore()
    const drawer = useDrawerStore()
    const view = useViewStore()
    sidebar.setArea(environment.path, 'explorer')
    if (view.page === 'settings') void view.navigate(view.arrangement ? { type: 'workspace' } : { type: 'grid' })
    if (drawer.narrow) drawer.show('toggle')
    else sidebar.setCollapsed(false)
    reveal(path, folder)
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
  // Gezeigte Ordner meldet der Store, solange er folgt (in der Liste von `EnvironmentView`,
  // architecture/100). Als ein Text, damit nur eine andere Auswahl zählt, nicht jede neue
  // Liste. Das Nullzeichen kommt in keinem Namen vor.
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
  const follow = followOnce(
    () => [
      // Der Inhalt kommt nur als Ereignis, ohne Anfrage dazu; darum ohne `followValue`.
      api.explorer.onListing((listing) => {
        // Der Ordner kann inzwischen zugeklappt sein.
        if (!tree.value.folders.includes(listing.folder)) return
        // Ein älterer Stand des Ordners, der nach einem neueren ankommt, ändert nichts (architecture/82).
        const known = listings.value.get(listing.folder)
        if (known && listing.revision <= known.revision) return
        listings.value.set(listing.folder, listing)
        triggerRef(listings)
      })
    ],
    following
  )

  return {
    rows: computed(() => tree.value.rows),
    /** Alle gezeigten Ordner sind gelesen. Vorher rücken Zeilen noch nach unten. */
    complete: computed(() => tree.value.complete),
    revealPath,
    reveal,
    showEntry,
    endReveal,
    toggle,
    collapseAll,
    follow
  }
})
