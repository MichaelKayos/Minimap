<script setup lang="ts">
/**
 * Die Leiste der Tabs über dem Hauptbereich (app-rahmen/92, 97, 99): eine `tablist` mit einem Tabstopp, Aktivieren
 * mit Enter oder Leertaste (manuell, weil ein Wechsel Felder neu aufbaut). Workspace-Tabs mit Symbol, der lose Tab
 * kursiv, „braucht dich“ als Punkt und Wort. Rechts „Neuer Workspace-Tab“ und „Alle Tabs“ mit Suche.
 */
import { computed, nextTick, ref, watch } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { indexOf, paneCount, type Tab } from './tabs'
import { words } from './texte'
import { useTabs } from './use-tabs'

const t = useMessages()
const w = computed(() => words())
const sessions = useSessionsStore()
const { tabs, active, announcement, needsYou, show, close, closeOthers, newWorkspace, keep, rename, moveTo } = useTabs()

const props = defineProps<{ allTabs?: boolean }>()

const bar = ref<HTMLElement>()
const focused = ref<number>()

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

function fileName(path: string): string {
  return path.split('/').at(-1) ?? path
}

/** Der Titel eines Tabs: Name des Workspace, Seite oder der eine Inhalt. */
function titleOf(tab: Tab): string {
  if (tab.kind === 'workspace') return tab.name ?? w.value.workspace(tab.number ?? 1)
  const view = tab.view
  if (view.kind === 'open') {
    const pane = view.layout.root.kind === 'pane' ? view.layout.root : undefined
    const content = pane?.content
    if (content?.kind === 'session') return sessions.sessions?.find((s) => s.id === content.id)?.title ?? w.value.pages.page
    if (content?.kind === 'file') return fileName(content.path)
    return w.value.pages.page
  }
  if (view.kind === 'features') return t.value.sidebar.ribbon.areas.features
  if (view.kind === 'board') return capitalized(fileName(view.feature))
  if (view.kind === 'settings') return t.value.sidebar.ribbon.settings
  const pages: Record<string, string> = w.value.pages
  return pages[view.kind] ?? capitalized(view.kind)
}

const kindOf = (tab: Tab): string =>
  tab.kind === 'workspace' ? w.value.workspaceKind(paneCount(tab)) : tab.kind === 'loose' ? w.value.loose : w.value.kept

function labelOf(tab: Tab): string {
  const count = needsYou(tab)
  const parts = [titleOf(tab), kindOf(tab)]
  if (count) parts.push(t.value.environment.switcher.needsYou(count))
  parts.push(w.value.position(indexOf(tabs.value, tab.id) + 1, tabs.value.list.length))
  return parts.join(', ')
}

const needsWord = (tab: Tab): string => {
  const count = needsYou(tab)
  return count === 1 ? t.value.status.session['needs-you'] : t.value.environment.switcher.needsYou(count)
}

/* Tastatur in der Leiste: ein Tabstopp, Pfeile wandern, Enter oder Leertaste zeigt (manuelle Aktivierung). */
const tabIndex = (tab: Tab): number => ((focused.value ?? tabs.value.active) === tab.id ? 0 : -1)

async function focusTab(id: number): Promise<void> {
  focused.value = id
  await nextTick()
  const element = bar.value?.querySelector<HTMLElement>(`[data-tab="${id}"]`)
  element?.focus()
  element?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function onKey(event: KeyboardEvent, tab: Tab): void {
  const list = tabs.value.list
  const at = indexOf(tabs.value, tab.id)
  const go = (index: number): void => {
    event.preventDefault()
    void focusTab(list[(index + list.length) % list.length]!.id)
  }
  const mod = event.ctrlKey || event.metaKey || event.altKey
  if (mod && event.shiftKey && (event.key === 'PageUp' || event.key === 'PageDown')) {
    event.preventDefault()
    const to = event.key === 'PageUp' ? at - 1 : at + 1
    moveTo(tab.id, to)
    announcement.value = w.value.moved(indexOf(tabs.value, tab.id) + 1, list.length)
    void focusTab(tab.id)
    return
  }
  if (event.key === 'ArrowRight') go(at + 1)
  else if (event.key === 'ArrowLeft') go(at - 1)
  else if (event.key === 'Home') go(0)
  else if (event.key === 'End') go(list.length - 1)
  else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    // Der Fokus bleibt in der Leiste (das Feld nähme ihn sonst); Tab führt weiter in den Inhalt.
    void show(tab.id).then(() => focusTab(tab.id))
  } else if (event.key === 'Delete') {
    event.preventDefault()
    void close(tab.id).then(() => focusTab(tabs.value.active))
  } else if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
    event.preventDefault()
    openMenu(tab, event.currentTarget as HTMLElement)
  }
}

function onPointer(event: MouseEvent, tab: Tab): void {
  if (event.button === 1) {
    event.preventDefault()
    void close(tab.id)
  }
}

/* Kontextmenü eines Tabs. */
const menu = ref<{ tab: Tab; x: number; y: number }>()
const menuElement = ref<HTMLElement>()
function openMenu(tab: Tab, anchor: HTMLElement, at?: MouseEvent): void {
  const box = anchor.getBoundingClientRect()
  menu.value = { tab, x: at?.clientX ?? box.left, y: at?.clientY ?? box.bottom }
  void nextTick(() => menuElement.value?.querySelector<HTMLElement>('button')?.focus())
}
function closeMenu(): void {
  const id = menu.value?.tab.id
  menu.value = undefined
  if (id !== undefined) void focusTab(id)
}
function menuKey(event: KeyboardEvent): void {
  const items = [...(menuElement.value?.querySelectorAll<HTMLElement>('button') ?? [])]
  const at = items.indexOf(document.activeElement as HTMLElement)
  if (event.key === 'Escape') {
    event.preventDefault()
    closeMenu()
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    items[(at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }
}
function act(run: (tab: Tab) => unknown): void {
  const tab = menu.value?.tab
  menu.value = undefined
  if (tab) void run(tab)
}

/* Benennen eines Workspace-Tabs in der Leiste. */
const naming = ref<number>()
const name = ref('')
function startNaming(tab: Tab): void {
  naming.value = tab.id
  name.value = tab.name ?? ''
  void nextTick(() => bar.value?.querySelector<HTMLInputElement>('input.tab-name')?.select())
}
function finishNaming(save: boolean): void {
  const id = naming.value
  if (id === undefined) return
  if (save) rename(id, name.value)
  naming.value = undefined
  void focusTab(id)
}

function onDouble(tab: Tab): void {
  if (tab.kind === 'loose') keep(tab.id)
  else if (tab.kind === 'workspace') startNaming(tab)
}

/* Ziehen ordnet um; ein Strich zeigt die Stelle. */
const dragging = ref<number>()
const dropAt = ref<number>()
function onDragOver(event: DragEvent, tab: Tab): void {
  if (dragging.value === undefined) return
  event.preventDefault()
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const at = indexOf(tabs.value, tab.id)
  dropAt.value = event.clientX > box.left + box.width / 2 ? at + 1 : at
}
function onDrop(): void {
  const id = dragging.value
  if (id === undefined || dropAt.value === undefined) return
  const from = indexOf(tabs.value, id)
  moveTo(id, dropAt.value > from ? dropAt.value - 1 : dropAt.value)
  dragging.value = dropAt.value = undefined
}

/* „Alle Tabs“ mit Suche. */
const listOpen = ref(false)
const query = ref('')
const hit = ref(0)
const hits = computed(() =>
  tabs.value.list.filter((tab) => titleOf(tab).toLowerCase().includes(query.value.trim().toLowerCase()))
)
watch(query, () => (hit.value = 0))
async function openList(): Promise<void> {
  listOpen.value = true
  query.value = ''
  await nextTick()
  document.querySelector<HTMLInputElement>('.all-tabs input')?.focus()
}
function closeList(): void {
  listOpen.value = false
  document.querySelector<HTMLElement>('.tab-strip .all-tabs-button')?.focus()
}
function listKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeList()
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const count = hits.value.length
    if (count) hit.value = (hit.value + (event.key === 'ArrowDown' ? 1 : -1) + count) % count
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const tab = hits.value[hit.value]
    if (tab) {
      listOpen.value = false
      void show(tab.id).then(() => focusTab(tab.id))
    }
  }
}
watch(
  () => props.allTabs,
  (open) => (open ? void openList() : (listOpen.value = false)),
  { immediate: true }
)

/* Der vordere Tab bleibt im Bild. */
watch(
  () => tabs.value.active,
  async (id) => {
    focused.value = undefined
    await nextTick()
    bar.value?.querySelector(`[data-tab="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
)

/* Beginnt ein Tab dahinter dich zu brauchen, sagt die App das einmal leise an (Entscheidung 9). */
let known = new Map<number, number>()
watch(
  () => tabs.value.list.map((tab) => [tab.id, needsYou(tab)] as const),
  (counts) => {
    const fresh = counts.filter(([id, count]) => count > 0 && !known.get(id) && id !== tabs.value.active)
    if (known.size && fresh.length) {
      const tab = tabs.value.list.find(({ id }) => id === fresh[0]![0])
      if (tab) announcement.value = w.value.backgroundNeedsYou(titleOf(tab))
    }
    known = new Map(counts)
  }
)
</script>

<template>
  <div class="tab-strip">
    <div
      ref="bar"
      class="tab-row"
      role="tablist"
      :aria-label="w.bar"
      @dragleave="dropAt = undefined"
      @drop.prevent="onDrop"
    >
      <div
        v-for="(tab, index) in tabs.list"
        :key="tab.id"
        role="tab"
        class="tab"
        :class="{
          active: tab.id === active.id,
          loose: tab.kind === 'loose',
          'drop-before': dropAt === index && dragging !== undefined,
          'drop-after': dropAt === index + 1 && index === tabs.list.length - 1 && dragging !== undefined
        }"
        :data-tab="tab.id"
        :aria-selected="tab.id === active.id"
        :aria-label="labelOf(tab)"
        :title="labelOf(tab)"
        :tabindex="tabIndex(tab)"
        draggable="true"
        @click="show(tab.id)"
        @auxclick="onPointer($event, tab)"
        @dblclick="onDouble(tab)"
        @contextmenu.prevent="openMenu(tab, $event.currentTarget as HTMLElement, $event)"
        @keydown="onKey($event, tab)"
        @dragstart="dragging = tab.id"
        @dragend="dragging = dropAt = undefined"
        @dragover="onDragOver($event, tab)"
      >
        <AppIcon v-if="tab.kind === 'workspace'" class="tab-icon" name="split" />
        <input
          v-if="naming === tab.id"
          v-model="name"
          class="tab-name"
          :aria-label="w.name"
          @click.stop
          @keydown.stop.enter="finishNaming(true)"
          @keydown.stop.esc="finishNaming(false)"
          @blur="finishNaming(true)"
        />
        <span v-else class="tab-title">{{ titleOf(tab) }}</span>
        <span v-if="needsYou(tab)" class="tab-status" aria-hidden="true">
          <span class="dot" />
          <span class="word">{{ needsWord(tab) }}</span>
          <span class="count">{{ needsYou(tab) }}</span>
        </span>
        <button
          type="button"
          class="tab-close"
          tabindex="-1"
          :aria-label="w.close"
          :title="w.close"
          @click.stop="close(tab.id)"
        >
          <AppIcon name="close" />
        </button>
      </div>
    </div>
    <button type="button" class="tab-tool" :aria-label="w.newTab" :title="w.newTab" @click="newWorkspace()">
      <AppIcon name="plus" />
    </button>
    <button
      type="button"
      class="tab-tool all-tabs-button"
      :aria-label="w.allTabs"
      :title="w.allTabs"
      :aria-expanded="listOpen"
      @click="listOpen ? closeList() : openList()"
    >
      <AppIcon name="down" />
    </button>

    <div v-if="listOpen" class="all-tabs" role="dialog" :aria-label="w.allTabs" @keydown="listKey">
      <input v-model="query" type="search" :placeholder="w.search" :aria-label="w.search" />
      <ul role="listbox" :aria-label="w.allTabs">
        <li
          v-for="(tab, index) in hits"
          :key="tab.id"
          role="option"
          :aria-selected="index === hit"
          :class="{ hit: index === hit, current: tab.id === active.id }"
          @click="((listOpen = false), show(tab.id))"
        >
          <AppIcon v-if="tab.kind === 'workspace'" name="split" />
          <span class="title" :class="{ loose: tab.kind === 'loose' }">{{ titleOf(tab) }}</span>
          <span v-if="needsYou(tab)" class="tab-status"><span class="dot" /><span class="word">{{ needsWord(tab) }}</span></span>
        </li>
        <li v-if="!hits.length" class="empty">{{ w.noHits }}</li>
      </ul>
    </div>

    <div
      v-if="menu"
      ref="menuElement"
      class="tab-menu"
      role="menu"
      :aria-label="w.menu(titleOf(menu.tab))"
      :style="{ left: `${menu.x}px`, top: `${menu.y}px` }"
      @keydown="menuKey"
      @focusout="(event) => !menuElement?.contains(event.relatedTarget as Node) && (menu = undefined)"
    >
      <button v-if="menu.tab.kind === 'loose'" type="button" role="menuitem" @click="act((tab) => keep(tab.id))">
        {{ w.keep }}
      </button>
      <button
        v-if="menu.tab.kind === 'workspace' && !menu.tab.saved"
        type="button"
        role="menuitem"
        @click="act(startNaming)"
      >
        {{ w.saveAs }}
      </button>
      <button
        v-if="menu.tab.kind === 'workspace' && menu.tab.saved"
        type="button"
        role="menuitem"
        @click="act(startNaming)"
      >
        {{ w.rename }}
      </button>
      <button type="button" role="menuitem" @click="act((tab) => closeOthers(tab.id))">{{ w.closeOthers }}</button>
      <button type="button" role="menuitem" @click="act((tab) => close(tab.id))">{{ w.close }}</button>
    </div>

    <div class="visually-hidden" role="status" aria-live="polite">{{ announcement }}</div>
  </div>
</template>

<style>
.tab-strip {
  position: relative;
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
.tab-strip .tab {
  position: relative;
  display: flex;
  flex: 0 1 240px;
  align-items: center;
  gap: 6px;
  min-width: 120px;
  padding: 0 4px 0 10px;
  container: tab / inline-size;
  border-right: 1px solid var(--line);
  color: var(--muted);
  font-size: 13px;
  cursor: default;
  user-select: none;
}
.tab-strip .tab:hover {
  background: var(--hover);
  color: var(--text);
}
.tab-strip .tab.active {
  background: var(--base);
  color: var(--text);
  font-weight: 600;
}
/* Die Linie oben wie am aktiven Feld (`.bar.active-half`). */
.tab-strip .tab.active::before {
  position: absolute;
  inset: 0 0 auto;
  height: 2px;
  background: var(--line-accent);
  content: '';
}
.tab-strip .tab:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
.tab-strip .tab.loose .tab-title {
  font-style: italic;
}
.tab-strip .tab.drop-before::after,
.tab-strip .tab.drop-after::after {
  position: absolute;
  inset: 4px auto 4px 0;
  width: 2px;
  background: var(--accent);
  content: '';
}
.tab-strip .tab.drop-after::after {
  inset: 4px 0 4px auto;
}
.tab-strip .tab-icon {
  flex: none;
  width: 14px;
  height: 14px;
}
.tab-strip .tab-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tab-strip .tab-name {
  flex: 1;
  min-width: 0;
  height: 22px;
  padding: 0 4px;
  border: 1px solid var(--line-accent);
  border-radius: var(--radius-s, 4px);
  background: var(--inset, var(--base));
  color: var(--text);
  font: inherit;
}
.tab-status {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  color: var(--amber);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.tab-status .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--amber);
}
.tab-strip .tab-status .count {
  display: none;
}
/* Schmal: Punkt und Zahl, das Wort bleibt im Namen und Tooltip. */
@container tab (max-width: 200px) {
  .tab-strip .tab-status .word {
    display: none;
  }
  .tab-strip .tab-status .count {
    display: inline;
  }
}
.tab-strip .tab-close {
  display: grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-s, 4px);
  background: none;
  color: var(--muted);
  visibility: hidden;
}
.tab-strip .tab.active .tab-close,
.tab-strip .tab:hover .tab-close {
  visibility: visible;
}
.tab-strip .tab-close:hover {
  background: var(--hover);
  color: var(--text);
}
.tab-strip .tab-close svg,
.tab-strip .tab-tool svg {
  width: 14px;
  height: 14px;
}
.tab-strip .tab-tool {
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
.tab-strip .tab-tool:hover,
.tab-strip .tab-tool[aria-expanded='true'] {
  background: var(--hover);
  color: var(--text);
}
.tab-strip .all-tabs,
.tab-strip .tab-menu {
  position: absolute;
  z-index: 40;
  padding: 4px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m, 7px);
  background: var(--surface);
}
.tab-strip .all-tabs {
  top: 34px;
  right: 4px;
  width: 340px;
}
.tab-strip .all-tabs input {
  width: 100%;
  height: 32px;
  margin-bottom: 4px;
}
.tab-strip .all-tabs ul {
  max-height: 360px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}
.tab-strip .all-tabs li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding: 0 8px;
  border-radius: var(--radius-s, 4px);
  font-size: 13px;
}
.tab-strip .all-tabs li svg {
  width: 14px;
  height: 14px;
  color: var(--muted);
}
.tab-strip .all-tabs li .title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tab-strip .all-tabs li .title.loose {
  font-style: italic;
}
.tab-strip .all-tabs li.hit {
  background: var(--selected);
}
.tab-strip .all-tabs li.current .title {
  font-weight: 600;
}
.tab-strip .all-tabs li.empty {
  color: var(--muted);
}
.tab-strip .tab-menu {
  position: fixed;
  display: flex;
  flex-direction: column;
  min-width: 200px;
}
.tab-strip .tab-menu button {
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--radius-s, 4px);
  background: none;
  color: var(--text);
  font: inherit;
  font-size: 13px;
  text-align: left;
}
.tab-strip .tab-menu button:hover,
.tab-strip .tab-menu button:focus-visible {
  background: var(--hover);
  outline: none;
}
@media (prefers-reduced-motion: reduce) {
  .tab-row {
    scroll-behavior: auto;
  }
}
</style>
