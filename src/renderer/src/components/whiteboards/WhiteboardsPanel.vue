<script setup lang="ts">
/**
 * Der Bereich Whiteboards der Seitenleiste (whiteboards/02 und 08, Spec Entscheidungen 2, 11 und
 * 13; Clickdummy `sidebar`): unter der Kopfzeile der Speicherbereich, bei offener Suche ihr Feld,
 * darunter eine Liste mit „Alle Whiteboards“ und „Vorlagen“, „Angeheftet“ in fester Höhe und dem
 * Gruppenbaum mit den Boards; Zeilen und Wege in `use-whiteboard-sidebar.ts`. Nur der Pfeil
 * klappt einen Zweig, der Gruppenname wählt die Ansicht der Übersicht, der Boardname öffnet den
 * Editor. Das Plus an „Gruppen“ legt eine Gruppe an, das Kontextmenü einer Gruppe eine
 * Untergruppe oder öffnet „Gruppe bearbeiten“ (whiteboards/04). Aus einem offenen Board führen
 * die Einträge erst weiter, nachdem es geschrieben oder verworfen ist (whiteboard-canvas/07).
 */
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { menuEntries } from '../../../../shared/commands'
import { whiteboardGroupCommands } from '../../../../shared/whiteboards/group-commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useNewWhiteboard } from '../../composables/use-new-whiteboard'
import { useWhiteboardGroups } from '../../composables/use-whiteboard-groups'
import { useWhiteboardNavigation } from '../../composables/use-whiteboard-navigation'
import { useWhiteboardSidebar } from '../../composables/use-whiteboard-sidebar'
import { toMenuItems } from '../../menus/menu-items'
import { useWhiteboardLibraryStore } from '../../stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '../../stores/whiteboard-overview'
import { useWhiteboardScopeStore } from '../../stores/whiteboard-scope'
import { useWhiteboardSideSearchStore } from '../../stores/whiteboard-side-search'
import { viewOfKey } from '../../whiteboards/group-rows'
import SidebarPlaceList from '../frame/SidebarPlaceList.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import WhiteboardGroupDialog from './WhiteboardGroupDialog.vue'
import WhiteboardScopeSwitch from './WhiteboardScopeSwitch.vue'

const t = useMessages()
const overview = useWhiteboardOverviewStore()
const scope = useWhiteboardScopeStore()
const library = useWhiteboardLibraryStore()
const search = useWhiteboardSideSearchStore()
const list = useTemplateRef('list')
const field = useTemplateRef('field')
const root = useTemplateRef('root')

/** Ohne die Übersicht lädt die Seitenleiste die Bibliothek selbst, damit der Gruppenbaum da ist. */
watch(
  () => scope.scope,
  (next) => {
    if (library.library?.scope !== next) void library.load(next)
  },
  { immediate: true }
)

const sidebar = useWhiteboardSidebar()
const grouping = useWhiteboardGroups(sidebar.showView)

/** Öffnet die Lupe die Suche, geht der Fokus ins Feld. */
watch(
  () => search.open,
  async (open) => {
    if (!open) return
    await nextTick()
    field.value?.focus()
  }
)

/** Escape schließt die Suche, der Fokus geht zurück an die Lupe der Kopfzeile. */
function closeSearch(): void {
  search.close()
  root.value?.closest('.area-panel')?.querySelector<HTMLElement>('[data-action="search"]')?.focus()
}

/** Enter öffnet den ersten Treffer, ↓ geht in die Liste. */
function onSearchKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeSearch()
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const first = sidebar.groups.value[0]?.rows[0]
    if (first && search.query.trim()) void sidebar.open(first.key)
  } else if (event.key === 'ArrowDown') {
    event.preventDefault()
    list.value?.focusList()
  }
}

interface Menu {
  id: string
  name: string
  opener: HTMLElement
  x: number
  y: number
}
const menu = shallowRef<Menu>()

/** Nur eine Gruppe hat ein Menü; „Alle Whiteboards“, „Ohne Gruppe“ und Boards nicht. */
function showMenu(key: string, opener: HTMLElement): void {
  const id = viewOfKey(key)
  const group = id === undefined ? undefined : grouping.tree.value.group(id)
  if (!group) return
  const box = opener.getBoundingClientRect()
  menu.value = { id: group.id, name: group.name, opener, x: box.left, y: box.bottom }
}

function closeMenu(restoreFocus: boolean): void {
  const opener = menu.value?.opener
  menu.value = undefined
  if (restoreFocus && opener?.isConnected) opener.focus()
}

const menuItems = computed(() => {
  const id = menu.value?.id
  if (id === undefined) return []
  return toMenuItems(menuEntries(whiteboardGroupCommands, t.value, undefined, api.host.id), {
    'whiteboard-group-subgroup': () => grouping.askCreate(id),
    'whiteboard-group-edit': () => grouping.askEdit(id)
  })
})

/** Der Pfeil einer Gruppe oder von „Ohne Gruppe“. */
function toggle(key: string): void {
  const id = viewOfKey(key)
  if (id !== undefined && id !== 'all') overview.toggle(id)
}

/**
 * Was die Kopfzeile der Seitenleiste braucht (`PluginList` in `SidePanel.vue`): die Lupe, „Neues Whiteboard …“ und
 * den Weg zu „Alle Whiteboards“, der vorher das offene Board fragt.
 */
const newWhiteboard = useNewWhiteboard()
const navigation = useWhiteboardNavigation()
defineExpose({
  focusList: () => list.value?.focusList(),
  showAddMenu: () => void newWhiteboard(),
  search: computed(() => ({ open: search.open, toggle: search.toggle })),
  overviewLink: computed(() => ({ back: navigation.item.value, open: () => navigation.showView('all') }))
})
</script>

<template>
  <div ref="root" class="scope">
    <WhiteboardScopeSwitch />
  </div>
  <div v-if="search.open" class="side-search">
    <input
      ref="field"
      v-model="search.query"
      type="search"
      autocomplete="off"
      :aria-label="t.whiteboards.sideSearch"
      :placeholder="t.whiteboards.sideSearch"
      @keydown="onSearchKey"
    />
  </div>
  <div class="contents">
    <SidebarPlaceList
      ref="list"
      :groups="sidebar.groups.value"
      :label="t.whiteboards.title"
      :empty="sidebar.empty.value"
      @open="(key) => void sidebar.open(key)"
      @toggle="toggle"
      @menu="showMenu"
      @action="() => grouping.askCreate()"
    />
  </div>
  <ContextMenu
    v-if="menu"
    :items="menuItems"
    :x="menu.x"
    :y="menu.y"
    :label="t.whiteboards.grouping.actions(menu.name)"
    @close="closeMenu"
  />
  <WhiteboardGroupDialog
    v-if="grouping.request.value"
    :request="grouping.request.value"
    :choices="grouping.choices.value"
    :busy="grouping.busy.value"
    :error="grouping.error.value"
    @close="grouping.cancel"
    @save="(name, target) => void grouping.submit(name, target)"
    @dissolve="() => void grouping.dissolve()"
  />
</template>

<style scoped>
.scope,
.side-search {
  padding: 0 16px 8px;
}

.side-search input {
  width: 100%;
}

/* Nur der Baum rollt; Kopfzeile, Speicherbereich und Suche bleiben stehen. */
.contents {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
</style>
