<script setup lang="ts">
/**
 * Die Leiste der Tabs über dem Hauptbereich (app-rahmen/92, Plan `.scratch/app-rahmen/specs/tabs.md`, aus dem
 * Clickdummy `prototype/tabs/TabLeiste.vue`): eine `tablist` mit einem Tabstopp. ←/→ wandern im Kreis, Pos1 und
 * Ende an den Rand, Enter oder Leertaste zeigen den Tab (manuell, weil ein Wechsel Felder neu aufbaut), Entf
 * schließt, Umschalt+F10 öffnet das Menü. Workspace-Tabs tragen das Symbol der Teilung, der lose Tab steht kursiv;
 * ein Doppelklick behält ihn, ein Mittelklick schließt einen Tab. Titel, Name und Tasten: `frame/tab-bar.ts`.
 * „+“ öffnet einen unbenannten Workspace-Tab; „Als Workspace speichern …“ und „Umbenennen …“ (auch Doppelklick auf
 * einen gespeicherten) fragen im Namensdialog der Bibliothek nach dem Namen (app-rahmen/93). Die Reihe rollt, der
 * vordere Tab bleibt im Bild (`use-tab-row.ts`); Ziehen ordnet um (`use-tab-drag.ts`); „Alle Tabs“ öffnet die Liste
 * mit Suche (`TabAllList.vue`, app-rahmen/99). Ein Feld, an seiner Kopfzeile auf einen Workspace-Tab gezogen, kommt dorthin
 * (`use-pane-tab-drop.ts`, app-rahmen/100).
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { usePaneTabDrop } from '../../composables/use-pane-tab-drop'
import { useAnchoredMenu } from '../../composables/use-row-menu'
import { useTabAttention } from '../../composables/use-tab-attention'
import { useTabDrag } from '../../composables/use-tab-drag'
import { useTabNames } from '../../composables/use-tab-names'
import { useTabRow } from '../../composables/use-tab-row'
import { useWorkspacePickerActions } from '../../composables/use-workspace-picker-actions'
import { toStored } from '../../frame/layout-memory'
import { tabNeedsYou, tabNeedsYouWord } from '../../frame/tab-attention'
import { tabElementId, tabKey, tabTexts, TAB_PANEL_ID, type TabEntry } from '../../frame/tab-bar'
import type { MenuItem } from '../../menus/menu-items'
import { useSessionsStore } from '../../stores/sessions'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useWorkspaceLibraryStore } from '../../stores/workspace-library'
import { layoutOf } from '../../frame/view-reducer'
import AppIcon from '../ui/AppIcon.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import TabAllList from './TabAllList.vue'
import TabStatus from './TabStatus.vue'
import WorkspaceNameDialog from './WorkspaceNameDialog.vue'

withDefaults(defineProps<{ folderName?: string }>(), { folderName: '' })

const t = useMessages()
const viewTabs = useViewTabsStore()
const sessions = useSessionsStore()
const library = useWorkspaceLibraryStore()
const picker = useWorkspacePickerActions(() => {})
const bar = useTemplateRef('bar')
const allButton = useTemplateRef('allButton')
const listOpen = ref(false)
const names = useTabNames()

/** Die Tabs mit Titel, Namen und „braucht dich“ (app-rahmen/97); `key` als Text für das Menü (`useAnchoredMenu`). */
const rows = computed(() =>
  viewTabs.tabList.map((tab: TabEntry, index, list) => {
    const needs = tabNeedsYou(tab.view, sessions.sessions)
    const texts = tabTexts(tab, index, list.length, t.value, names, tabNeedsYouWord(needs, t.value))
    return { ...tab, ...texts, key: String(tab.id), needs }
  })
)
type Row = (typeof rows.value)[number]
const ready = () => sessions.sessions !== undefined
useTabAttention({ tabs: () => rows.value, front: () => viewTabs.frontTab?.id, ready })

/* Ein Tabstopp: der zuletzt mit Pfeilen erreichte Tab, sonst der vordere. */
const focused = ref<number>()
const stop = computed(() => rows.value.find(({ id }) => id === focused.value)?.id ?? viewTabs.frontTab?.id)
watch(
  () => viewTabs.frontTab?.id,
  () => (focused.value = undefined)
)

const ids = () => rows.value.map(({ id }) => id)
const { reveal, onWheel } = useTabRow({ row: () => bar.value, front: () => viewTabs.frontTab?.id, ids })
const drag = useTabDrag({
  ids,
  elements: () => [...(bar.value?.children ?? [])] as HTMLElement[],
  move: viewTabs.moveTab
})
const paneDrop = usePaneTabDrop()

async function focusTab(id: number | undefined): Promise<void> {
  focused.value = id
  await nextTick()
  bar.value?.querySelector<HTMLElement>(`[data-tab="${id ?? stop.value}"]`)?.focus()
  reveal(id ?? stop.value)
}

/** Zeigt den Tab; mit der Tastatur bleibt der Fokus in der Leiste, Tab führt weiter in den Inhalt. */
async function show(row: Pick<Row, 'id'>, keepFocus = false): Promise<void> {
  await viewTabs.showTab(row.id)
  if (keepFocus) await focusTab(row.id)
}

async function close(row: Row, keepFocus = false): Promise<void> {
  const closed = await viewTabs.closeTab(row.id)
  if (keepFocus) await focusTab(closed ? viewTabs.frontTab?.id : row.id)
}

/** Der gespeicherte Workspace des Tabs, wenn er einer ist (nicht der Entwurf einer Vorlage). */
const savedView = (row: Row) => library.views.find(({ id }) => id === row.workspaceId)

/** Ein Doppelklick behält den losen Tab und benennt einen gespeicherten Workspace-Tab um. */
function onDblclick(row: Row): void {
  if (row.kind === 'loose') void viewTabs.keepTab(row.id)
  else if (savedView(row)) rename(row)
}

/** Die Bibliothek nimmt erst Namen an, wenn sie geladen ist und nichts anderes schreibt. */
const libraryFree = (): boolean => library.ready && !library.pending

function rename(row: Row): void {
  const saved = savedView(row)
  if (saved && libraryFree()) picker.askName('rename', { id: saved.id, name: saved.name, kind: 'view' })
}

function saveAs(row: Row): void {
  const layout = layoutOf(row.view)
  if (layout && libraryFree()) picker.askName('view', undefined, toStored(layout, true), row.id)
}

function onKeydown(event: KeyboardEvent, row: Row, index: number): void {
  const action = tabKey(event, index, rows.value.length)
  if (!action) return
  event.preventDefault()
  if (action.kind === 'focus') void focusTab(rows.value[action.index]?.id)
  else if (action.kind === 'activate') void show(row, true)
  else if (action.kind === 'close') void close(row, true)
  else openMenuBelow(row, event.currentTarget as HTMLElement)
}

/** Ein Mittelklick schließt den Tab. */
function onAuxclick(event: MouseEvent, row: Row): void {
  if (event.button !== 1) return
  event.preventDefault()
  void close(row)
}

/*
 * Das Kontextmenü eines Tabs (Plan, „Schließen“): „Tab behalten“ am losen Tab, „Als Workspace speichern …“ am
 * unbenannten Workspace-Tab, „Umbenennen …“ am gespeicherten, „Andere Tabs schließen“ und „Tab schließen“.
 */
const { menu, menuRow, showMenu, closeMenu } = useAnchoredMenu(() => rows.value.map((row) => ({ ...row, id: row.key })))
const menuItems = computed<MenuItem[]>(() => {
  const row = rows.value.find(({ key }) => key === menuRow.value?.key)
  if (!row) return []
  const m = t.value.tabs
  const workspace = row.kind === 'workspace'
  return [
    ...(row.kind === 'loose' ? [{ id: 'tab-keep', label: m.keep, run: () => void viewTabs.keepTab(row.id) }] : []),
    ...(workspace && !savedView(row) ? [{ id: 'tab-save', label: m.saveAs, run: () => saveAs(row) }] : []),
    ...(workspace && savedView(row) ? [{ id: 'tab-rename', label: m.rename, run: () => rename(row) }] : []),
    ...(rows.value.length > 1
      ? [{ id: 'tab-close-others', label: m.closeOthers, run: () => void viewTabs.closeOtherTabs(row.id) }]
      : []),
    { id: 'tab-close', label: m.close, run: () => void close(row, true) }
  ]
})
const naming = computed(() => rows.value.find(({ id }) => id === picker.name.value?.tab)?.title)
const keyboardMenu = ref(false)

function openMenuAt(event: MouseEvent, row: Row): void {
  keyboardMenu.value = false
  showMenu(row.key, event.clientX, event.clientY, event.currentTarget as HTMLElement)
}

function openMenuBelow(row: Row, element: HTMLElement): void {
  keyboardMenu.value = true
  const box = element.getBoundingClientRect()
  showMenu(row.key, box.left, box.bottom, element)
}
</script>

<template>
  <div class="tab-bar">
    <div
      ref="bar"
      class="tab-row"
      role="tablist"
      :aria-label="t.tabs.bar"
      @wheel="onWheel"
      @dragover="drag.over"
      @dragleave="drag.leave"
      @drop="drag.drop"
    >
      <div
        v-for="(row, index) in rows"
        :key="row.id"
        role="tab"
        class="tab"
        :class="{
          active: row.front,
          loose: row.kind === 'loose',
          'drop-before': drag.lineAt(index) === 'before',
          'drop-after': drag.lineAt(index) === 'after',
          'pane-drop': paneDrop.over.value === row.id
        }"
        :id="tabElementId(row.id)"
        :data-tab="row.id"
        :aria-selected="row.front"
        :aria-controls="TAB_PANEL_ID"
        :aria-label="row.label"
        :title="row.tooltip"
        :tabindex="row.id === stop ? 0 : -1"
        draggable="true"
        @click="show(row)"
        @auxclick="onAuxclick($event, row)"
        @mousedown.middle.prevent
        @dblclick="onDblclick(row)"
        @contextmenu.prevent="openMenuAt($event, row)"
        @keydown="onKeydown($event, row, index)"
        @dragstart="drag.start(row.id, $event)"
        @dragend="drag.end"
        v-on="paneDrop.on(row.id)"
      >
        <AppIcon v-if="row.kind === 'workspace'" class="tab-icon" name="split" />
        <span class="tab-title truncate">{{ row.title }}</span>
        <TabStatus v-if="row.needs" :count="row.needs" />
        <button
          type="button"
          class="tab-close"
          tabindex="-1"
          :aria-label="t.tabs.close"
          :title="t.tabs.close"
          @click.stop="close(row)"
          @dblclick.stop
        >
          <AppIcon name="close" />
        </button>
      </div>
    </div>
    <button
      type="button"
      class="tab-tool tab-new"
      :aria-label="t.tabs.newTab"
      :title="t.tabs.newTab"
      @click="viewTabs.newWorkspaceTab()"
    >
      <AppIcon name="plus" />
    </button>
    <button
      ref="allButton"
      type="button"
      class="tab-tool tab-all"
      aria-haspopup="dialog"
      :aria-expanded="listOpen"
      :aria-label="t.tabs.allTabs"
      :title="t.tabs.allTabs"
      @click="listOpen = !listOpen"
    >
      <AppIcon name="down" />
    </button>
    <TabAllList
      v-model:open="listOpen"
      :rows="rows"
      :anchor="allButton"
      @show="(id, keyboard) => show({ id }, keyboard)"
    />
    <ContextMenu
      v-if="menu && menuRow"
      :key="menu.id"
      :items="menuItems"
      :x="menu.x"
      :y="menu.y"
      :label="t.tabs.menu(menuRow.title)"
      :focus-first="keyboardMenu"
      @close="closeMenu"
    />
    <WorkspaceNameDialog
      v-if="picker.name.value"
      :request="picker.name.value"
      :source-name="naming ?? library.activeName ?? t.tabs.workspace(1)"
      :folder-name="folderName"
      :busy="library.pending"
      :error="picker.error.value"
      @close="picker.cancel"
      @save="picker.submit"
    />
  </div>
</template>

<style scoped>
.tab-bar {
  display: flex;
  flex: none;
  align-items: stretch;
  height: 32px;
  border-bottom: 1px solid var(--line);
  background: var(--sidebar);
}

.tab-row {
  display: flex;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.tab {
  position: relative;
  display: flex;
  flex: 0 1 240px;
  align-items: center;
  container: tab / inline-size;
  gap: 6px;
  min-width: 120px;
  padding: 0 4px 0 10px;
  border-right: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--text-m);
  cursor: default;
  user-select: none;
}

.tab:hover {
  background: var(--hover);
  color: var(--text);
}

.tab.active {
  background: var(--base);
  color: var(--text);
  font-weight: 600;
}

/* Die Linie oben wie am aktiven Feld (`.bar.active-half`). */
.tab.active::before {
  position: absolute;
  inset: 0 0 auto;
  height: 2px;
  background: var(--line-accent);
  content: '';
}

/* Ein gezogenes Feld fällt in diesen Tab (app-rahmen/100): ohne Bewegung, nur Fläche und Rand. */
.tab.pane-drop {
  background: var(--accent-bg);
  color: var(--text);
  box-shadow: inset 0 0 0 2px var(--accent);
}

/* Der Strich zeigt beim Ziehen, wohin der Tab fällt. */
.tab.drop-before::after,
.tab.drop-after::after {
  position: absolute;
  inset: 4px auto 4px 0;
  width: 2px;
  background: var(--accent);
  content: '';
}

.tab.drop-after::after {
  inset: 4px 0 4px auto;
}

.tab:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.tab.loose .tab-title {
  font-style: italic;
}

.tab-icon {
  flex: none;
  width: 14px;
  height: 14px;
}

/* Schmal braucht der Titel die Breite mehr als das Zeichen der Art; die Art steht im Namen des Tabs. */
@container tab (max-width: 160px) {
  .tab-icon {
    display: none;
  }
}

.tab-title {
  flex: 1;
  min-width: 0;
}

.tab-close {
  display: grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-s);
  background: none;
  color: var(--muted);
  visibility: hidden;
}

.tab.active .tab-close,
.tab:hover .tab-close,
.tab:focus-visible .tab-close {
  visibility: visible;
}

.tab-close:hover {
  background: var(--hover);
  color: var(--text);
}

.tab-close svg {
  width: 14px;
  height: 14px;
}

.tab-tool {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  padding: 0;
  border: 0;
  border-left: 1px solid var(--line);
  background: none;
  color: var(--muted);
}

.tab-tool:hover,
.tab-all[aria-expanded='true'] {
  background: var(--hover);
  color: var(--text);
}

.tab-tool:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.tab-tool svg {
  width: 14px;
  height: 14px;
}
</style>
