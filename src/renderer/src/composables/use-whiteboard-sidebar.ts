/**
 * Was die Whiteboard-Seitenleiste zeigt und wohin ihre Zeilen führen (whiteboards/08, Spec
 * Entscheidungen 2, 11 und 13; Clickdummy `sideContents`): oben „Alle Whiteboards“ und
 * „Vorlagen“, darunter „Angeheftet“ mit den angehefteten Boards der gezeigten Ansicht, fest
 * zwei Zeilen hoch, und der Gruppenbaum mit den Boards. Während der Suche stehen statt dessen
 * nur die Treffer da. Genau eine Zeile ist aktuell: ein offenes, angeheftetes Board unter
 * „Angeheftet“, sonst seine Zeile im Baum, ohne Board die gezeigte Ansicht. Gleichnamige Boards tragen rechts ihren Ordner.
 */
import { computed } from 'vue'
import { groupTree } from '../../../shared/whiteboards/group-tree'
import type { SideListGroup } from '../frame/sidebar-lists'
import { useWhiteboardOverviewStore } from '../stores/whiteboard-overview'
import { useWhiteboardSideSearchStore } from '../stores/whiteboard-side-search'
import { boardOfKey, boardRow, groupRows, viewOfKey } from '../whiteboards/group-rows'
import { searchRows } from '../whiteboards/search-rows'
import { useMessages } from './use-i18n'
import { useLibraryBoards } from './use-library-boards'
import { useWhiteboardNavigation } from './use-whiteboard-navigation'
import { useWhiteboardPriority } from './use-whiteboard-priority'

/** Die Zeile der Vorlagen (whiteboard-vorlagen/01); keine Ansicht der Boards. */
const TEMPLATES_KEY = 'templates'
/** Vorsilbe der Zeilen angehefteter Boards; dahinter die ID des Boards. */
const PIN_KEY = 'pin:'
/** „Angeheftet“ ist fest so viele Zeilen hoch; weitere rollen darin (Clickdummy `pin-section`). */
const PIN_ROWS = 2

export function useWhiteboardSidebar() {
  const t = useMessages()
  const overview = useWhiteboardOverviewStore()
  const search = useWhiteboardSideSearchStore()
  const nav = useWhiteboardNavigation()
  const priority = useWhiteboardPriority()

  const { current, boards } = useLibraryBoards()
  const groupList = computed(() => current.value?.groups ?? [])
  /** Das offene Board des gewählten Bereichs. */
  const openId = computed(() => boards.value.find((board) => nav.isOpen(board.path))?.id)
  /** Steht das offene Board unter „Angeheftet“, ist dort seine Zeile aktuell, nicht im Baum. */
  const treeOpen = computed(() => (openId.value && priority.isPinned(openId.value) ? undefined : openId.value))
  const searching = computed(() => search.query.trim() !== '')

  const tree = (): SideListGroup[] => {
    const words = t.value.whiteboards
    return [
      {
        // „Archiv“ folgt hier mit whiteboards/10 (Umsetzungslauf, Entscheidung 1).
        key: 'library',
        rows: [
          { key: 'all', icon: 'cards', title: words.all, current: nav.currentView.value === 'all' },
          {
            key: TEMPLATES_KEY,
            icon: 'layers',
            title: t.value.whiteboardTemplates.title,
            current: nav.templatesCurrent.value
          }
        ]
      },
      {
        key: 'pinned',
        heading: words.priority.pinned,
        empty: words.priority.noPins,
        fixedRows: PIN_ROWS,
        rows: priority.pinnedBoards.value.map((pin) => ({
          ...boardRow(boards.value.find((board) => board.id === pin.id) ?? pin, openId.value),
          key: `${PIN_KEY}${pin.id}`
        }))
      },
      {
        key: 'groups',
        heading: words.groups,
        action: { label: words.grouping.newGroup },
        rows: groupRows(
          {
            groups: groupList.value,
            boards: boards.value,
            views: current.value?.views ?? {},
            collapsed: overview.collapsed,
            current: nav.currentView.value,
            openBoard: treeOpen.value
          },
          { ungrouped: words.ungrouped, ...words.grouping }
        )
      }
    ]
  }

  const hits = (): SideListGroup[] => [
    {
      key: 'hits',
      heading: t.value.whiteboards.hits,
      rows: searchRows(
        {
          groups: groupList.value,
          boards: boards.value,
          query: search.query,
          current: nav.currentView.value,
          openBoard: openId.value
        },
        t.value.whiteboards.grouping
      )
    }
  ]

  const groups = computed<SideListGroup[]>(() => (searching.value ? hits() : tree()))
  /** Ohne Treffer sagt die Liste „Keine Treffer“, ohne Boards „Noch keine Whiteboards“. */
  const empty = computed(() => (searching.value ? t.value.whiteboards.noMatch : t.value.whiteboards.empty))

  /** Ein Treffer führt aus der Suche: Danach steht der Baum, die gewählte Gruppe aufgedeckt. */
  function leaveSearch(group: string | undefined): void {
    if (!searching.value) return
    search.close()
    if (group === undefined) return
    const ids = groupTree(groupList.value)
    const ancestors: string[] = []
    for (let at = ids.parentOf(group); at !== undefined; at = ids.parentOf(at)) ancestors.push(at)
    overview.reveal(ancestors)
  }

  async function open(key: string): Promise<void> {
    if (key === TEMPLATES_KEY) return nav.showTemplates()
    const pinned = key.startsWith(PIN_KEY) ? key.slice(PIN_KEY.length) : undefined
    const pin = priority.pinnedBoards.value.find((board) => board.id === pinned)
    if (pin) return void (await nav.openBoard(pin))
    const board = boards.value.find((entry) => entry.id === boardOfKey(key))
    if (board) {
      // Aus dem Baum gilt danach die Gruppe des Boards, aus der Suche „Alle Whiteboards“.
      const within = searching.value ? 'all' : (board.group ?? 'ungrouped')
      leaveSearch(undefined)
      return void (await nav.openBoard(board, { within }))
    }
    const view = viewOfKey(key)
    if (view === undefined) return
    leaveSearch(view)
    await nav.showView(view)
  }

  return { groups, empty, open, showView: nav.showView }
}
