<script setup lang="ts">
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { measureAfterPaint } from '../../shell/performance'
import { shortcutsFor } from '../../shell/shortcuts'
import LoadingNotice from '../frame/LoadingNotice.vue'
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { startFileDrag } from '../../explorer/file-drag'
import {
  isDeleteKey,
  isMoveKey,
  nextSelectable,
  pageSize,
  scrollTopToShow,
  TypeAhead
} from '../../explorer/explorer-navigation'
import {
  anchorWhenExtending,
  clickOutcome,
  cursorRowIndex,
  deleteTargets,
  firstRendered,
  inTreeOrder,
  isHighlighted,
  isHiddenPath,
  menuTargets,
  renderedCount,
  revealScrollTop,
  ROW_HEIGHT,
  rowTitle,
  stillShown
} from '../../explorer/explorer-view'
import { entryMention, sessionFiles } from '../../terminal/mention'
import { nextFocus, rangeOf } from '../../../../shared/explorer-delete'
import { useDeletingStore } from '../../stores/deleting'
import { useExplorerStore, type ExplorerRow } from '../../stores/explorer'
import { useTerminalsStore } from '../../stores/terminals'
import { useStartReportStore } from '../../stores/start-report'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useEntryMenuStore } from '../../stores/entry-menu'
import { useViewStore } from '../../stores/view'
import { siblingPlaces, treeMove } from '../../explorer/explorer-keys'
import ExplorerEntryRow from './ExplorerEntryRow.vue'

/** Der Datei-Baum der Umgebung, nur zum Lesen. */
defineProps<{ environmentName: string }>()
const emit = defineEmits<{ 'open-file': [path: string] }>()

const store = useExplorerStore()
const startReport = useStartReportStore()
const terminals = useTerminalsStore()
const dialogs = useDialogsStore()
const drag = useDragStore()
const entryMenu = useEntryMenuStore()
const mainView = useViewStore()
const deleting = useDeletingStore()
const t = useMessages()
/** macOS wählt mit Cmd einzeln dazu und löscht mit Cmd+Rücktaste, die anderen mit Strg und Entf. */
const isMac = api.host.id === 'darwin'
const searchShortcut = shortcutsFor(api.host).command('fileSearch')
const activeFile = computed(() => mainView.activeFile)

const scroller = useTemplateRef('scroller')
const tree = useTemplateRef('tree')
const scrollTop = ref(0)
const height = ref(0)
const cursorPath = ref<string>()
/**
 * Die Mehrfachauswahl (dateien/24), in der Reihenfolge, in der sie entstand.
 * Leer heißt: wie bisher, nur die Datei in der Vorschau ist hervorgehoben.
 */
const selection = ref<string[]>([])
/** Von hier aus wählen Umschalt-Klick und Umschalt+Pfeil einen Bereich. */
const anchorPath = ref<string>()
const selected = computed(() => new Set(selection.value))
/** Stelle und Zahl der Geschwister je Zeile, aus dem ganzen Baum und nicht aus dem Ausschnitt. */
const places = computed(() => siblingPlaces(store.rows))
/** Die Pfade aller Einträge in der Reihenfolge des Baums. */
const entryPaths = computed(() => store.rows.flatMap((row) => (row.kind === 'note' ? [] : [row.path])))
/** Die Auswahl in der Reihenfolge des Baums. */
const orderedSelection = (): string[] => inTreeOrder(entryPaths.value, selected.value)
const isSelected = (row: EntryRow): boolean => isHighlighted(selected.value, activeFile.value, row.path)

// Nur die sichtbaren Zeilen entstehen im Dokument: Ein Ordner wie
// `node_modules` hat leicht Tausende.
const first = computed(() => firstRendered(scrollTop.value, height.value, store.rows.length))
const visible = computed(() => store.rows.slice(first.value, first.value + renderedCount(height.value)))

// Der Baum behält den Fokus beim Scrollen, auch wenn dabei einzelne Zeilen ersetzt werden.
const cursorIndex = computed(() =>
  cursorRowIndex(visible.value, first.value, scrollTop.value, height.value, cursorPath.value ?? activeFile.value)
)

// Wird der Baum kürzer, schiebt der Browser die Stelle nach oben, ohne das
// immer zu melden.
watch(
  () => store.rows.length,
  () => (scrollTop.value = scroller.value?.scrollTop ?? 0),
  { flush: 'post' }
)

// Was im Baum nicht mehr zu sehen ist, etwa unter einem zugeklappten Ordner, löscht Entf nicht.
watch(entryPaths, (paths) => {
  if (!selection.value.length) return
  const remaining = stillShown(selection.value, new Set(paths))
  if (remaining !== selection.value) selection.value = [...remaining]
})

// Nach dem Löschen: Auswahl leeren, Fokus auf den nächsten Eintrag, der bleibt.
let rowsBeforeDelete: string[] = []
watch(
  () => deleting.current,
  (run) => {
    if (!run) return
    if (run.deleted === undefined) {
      rowsBeforeDelete = entryPaths.value
      return
    }
    if (!run.deleted.length) return
    const next = nextFocus(rowsBeforeDelete, run.deleted)
    selection.value = []
    anchorPath.value = next
    if (next !== undefined) cursorPath.value = next
    const focused = document.activeElement
    if (!focused || focused === document.body || focused === tree.value) tree.value?.focus({ preventScroll: true })
  }
)

// Erst wenn alle Ordner gelesen sind: Später eintreffende Listen darüber
// schöben die Zeile sonst wieder aus dem Blick.
watch(
  () => [store.revealPath, store.rows, store.complete, height.value] as const,
  ([path, rows, complete]) => {
    const element = scroller.value
    if (path === undefined || !complete || !element?.clientHeight) return
    const index = rows.findIndex((row) => row.kind !== 'note' && row.path === path)
    if (index < 0) return
    const target = revealScrollTop(index, element.scrollTop, element.clientHeight)
    if (target !== undefined) {
      element.scrollTop = target
      scrollTop.value = element.scrollTop
    }
    store.endReveal()
  },
  { flush: 'post' }
)

// Wer die Vorschau der Datei verlässt, bevor sie im Baum ankommt, will nicht
// mehr dorthin.
watch(activeFile, (path) => {
  if (path !== undefined) cursorPath.value = path
  if (path !== store.revealPath) store.endReveal()
})

// Der Baum ist gelesen und gezeichnet: Das Fenster einer Umgebung ist bedienbar (stores/start-report.ts).
watch(
  () => store.complete,
  (complete) => {
    if (complete) void nextTick(() => startReport.markUsable())
  },
  { immediate: true }
)

let resizes: ResizeObserver | undefined
onMounted(() => {
  resizes = new ResizeObserver(() => (height.value = scroller.value?.clientHeight ?? 0))
  if (scroller.value) resizes.observe(scroller.value)
  store.follow()
})
onUnmounted(() => {
  resizes?.disconnect()
})

type EntryRow = Exclude<ExplorerRow, { kind: 'note' }>

/** Was die Zeile beim Ziehen aufs Terminal einfügt. */
function mentionOf(row: EntryRow): string | undefined {
  return entryMention(row.link, row.path)
}

/** Die Datei steht schon in einem Feld: Sie bleibt dort, ein Klick macht das Feld aktiv. */
const inField = (row: EntryRow): boolean => row.kind === 'file' && mainView.filesInPanes.has(row.path)

const titleOf = (row: EntryRow): string => rowTitle(row, t.value.files.explorer)

/** Die Zeile unter dem Cursor für Screenreader. */
const activeDescendant = computed(() =>
  cursorIndex.value === undefined ? undefined : `explorer-row-${cursorIndex.value}`
)

/** `index`: die Stelle der Zeile im ganzen Baum. */
function rowClass(row: EntryRow, index: number): Record<string, boolean> {
  return { dotfile: isHiddenPath(row.path), cursor: cursorIndex.value === index, selected: isSelected(row) }
}

/** Nur Ordner, in die die App hineinsieht, sind auf- oder zugeklappt. */
function expandedState(row: EntryRow): boolean | undefined {
  return row.expandable ? row.expanded : undefined
}

function isDraggable(row: EntryRow): boolean {
  return mentionOf(row) !== undefined && !inField(row)
}

function dragStarted(event: DragEvent, row: EntryRow): void {
  const mention = mentionOf(row)
  if (mention === undefined || inField(row) || !event.dataTransfer) return event.preventDefault()
  startFileDrag(event.dataTransfer, mention, row.path, row.kind)
  // Ein Ordner lässt sich nicht neben das Vollbild ziehen: keine Randzonen.
  if (row.kind === 'file') drag.fileDragStarted()
}

/** Strg/Cmd-Klick schaltet einen Eintrag um, Umschalt-Klick wählt bis zu ihm. Sonst öffnet der Klick. */
function pointed(event: MouseEvent, row: EntryRow): void {
  const toggle = isMac ? event.metaKey : event.ctrlKey
  const outcome = clickOutcome(
    { selection: selection.value, anchor: anchorPath.value, cursor: cursorPath.value, active: activeFile.value },
    entryPaths.value,
    row.path,
    { toggle, shift: event.shiftKey }
  )
  anchorPath.value = outcome.anchor
  if (outcome.kind === 'open') {
    selection.value = []
    clicked(row)
    return
  }
  tree.value?.focus({ preventScroll: true })
  selection.value = outcome.selection
  cursorPath.value = row.path
}

/** Entf: die Auswahl löschen, ohne Auswahl den Eintrag unter dem Cursor. */
function deleteSelection(row: EntryRow): void {
  void deleting.remove(deleteTargets(selection.value, orderedSelection(), row.path))
}

function clicked(row: EntryRow): void {
  cursorPath.value = row.path
  tree.value?.focus({ preventScroll: true })
  if (row.expandable) {
    measureAfterPaint('minimap.explorer.toggle-folder')
    store.toggle(row.path)
  } else if (row.kind === 'file') {
    measureAfterPaint('minimap.explorer.open-file')
    // Eine Canvas mit Änderungen fragt erst; wer danach den Fokus setzt, kommt erst nach dem Wechsel dran.
    void terminals.showFile(row.path).then(() => emit('open-file', row.path))
  }
}

function moveCursor(index: number, step: number): void {
  const element = scroller.value
  if (!element) return
  const next = nextSelectable(store.rows, index, step)
  if (next === undefined) return
  cursorPath.value = store.rows[next]!.path
  element.scrollTop = scrollTopToShow(next, element.scrollTop, element.clientHeight, ROW_HEIGHT)
  scrollTop.value = element.scrollTop
}

const typeAhead = new TypeAhead()

/** Springt zum ersten Eintrag mit dem, was gerade getippt wurde. */
function jumpByTyping(key: string, index: number): void {
  const next = typeAhead.find(store.rows, index, key)
  if (next !== undefined) moveCursor(next, 1)
}

/**
 * Die erste Taste kann vor der ersten Meldung des ResizeObserver kommen: Dann sind Höhe und Stelle
 * noch 0 und der Cursor nicht berechenbar. Das Element ist aber schon gemessen, also von dort lesen.
 */
function measureNow(): void {
  const element = scroller.value
  if (!element || height.value > 0) return
  height.value = element.clientHeight
  scrollTop.value = element.scrollTop
}

function navigate(event: KeyboardEvent): void {
  measureNow()
  const index = cursorIndex.value
  const row = index === undefined ? undefined : store.rows[index]
  if (isDeleteKey(event, isMac)) {
    // Auch ohne Eintrag unter dem Cursor gehört die Taste dem Baum.
    event.preventDefault()
    if (!event.repeat && row && row.kind !== 'note') deleteSelection(row)
    return
  }
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
  if (index === undefined || !row || row.kind === 'note') return
  const extending = beforeMove(event, row)
  if (!keyUsed(event, index, row)) return
  if (extending) selectToCursor()
  event.preventDefault()
  store.endReveal()
}

/**
 * Vor einer Bewegung: Mit Umschalt beginnt der Bereich an der Zeile (oder bleibt am Anker einer
 * Auswahl), ohne Umschalt ist die Auswahl weg. Gibt zurück, ob die Bewegung die Auswahl erweitert.
 */
function beforeMove(event: KeyboardEvent, row: EntryRow): boolean {
  if (!isMoveKey(event.key)) return false
  if (event.shiftKey) {
    anchorPath.value = anchorWhenExtending(selection.value, anchorPath.value, row.path)
    return true
  }
  selection.value = []
  anchorPath.value = undefined
  return false
}

/** Wählt vom Anker bis zum Cursor. */
function selectToCursor(): void {
  if (anchorPath.value === undefined || cursorPath.value === undefined) return
  selection.value = rangeOf(entryPaths.value, anchorPath.value, cursorPath.value)
}

/** Führt die Taste an der Zeile unter dem Cursor aus. `false`: Sie gehört jemand anderem. */
function keyUsed(event: KeyboardEvent, index: number, row: EntryRow): boolean {
  const move = treeMove(event.key, store.rows, index, pageSize(height.value, ROW_HEIGHT))
  if (move?.kind === 'move') moveCursor(move.index, move.step)
  else if (move?.kind === 'toggle') clicked(row)
  if (move) return true
  return otherKeyUsed(event, index, row)
}

/** Tasten außer den Bewegungen: öffnen, Menü, Auswahl leeren, Tippen zum Springen. */
function otherKeyUsed(event: KeyboardEvent, index: number, row: EntryRow): boolean {
  switch (event.key) {
    case ' ':
      // Mitten im Tippen gehört das Leerzeichen zum Namen.
      if (typeAhead.typing()) jumpByTyping(event.key, index)
      else if (!event.repeat) clicked(row)
      return true
    case 'Enter':
      if (!event.repeat) clicked(row)
      return true
    case 'ContextMenu':
    case 'F10':
      if (event.key === 'F10' && !event.shiftKey) return false
      showMenu(row)
      return true
    case 'Escape':
      if (!selection.value.length) return false
      selection.value = []
      return true
    default:
      if ([...event.key].length !== 1) return false
      jumpByTyping(event.key, index)
      return true
  }
}

/**
 * Was „In Session einfügen“ für das gerade gezeigte Menü einfügt. Das Menü
 * selbst gibt nur den Pfad zurück, der Text steht nie im Hauptprozess.
 */
function showMenu(row: EntryRow): void {
  // Gehört der Eintrag zur Auswahl, gilt „Löschen …“ für die ganze Auswahl,
  // „Neue Session mit Datei…“ für ihre Dateien (session-templates/10).
  const targets = menuTargets(selected.value, orderedSelection(), row.path)
  const selectedRows = store.rows.filter(
    (entry): entry is EntryRow => entry.kind !== 'note' && selected.value.has(entry.path)
  )
  entryMenu.showEntryMenu(row.path, mentionOf(row), row.kind === 'file', {
    targets,
    sessionFiles: sessionFiles(row, selectedRows),
    inPane: inField(row)
  })
}
</script>

<template>
  <header>
    <!-- Wie „Session suchen“ im anderen Reiter: öffnet die Dateisuche (Strg+P). -->
    <div class="search-row">
      <button
        class="search-trigger"
        type="button"
        :aria-label="t.files.explorer.searchFile"
        :title="t.files.explorer.searchFileShortcut(searchShortcut)"
        @click="dialogs.openSearch"
      >
        <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="8.5" cy="8.5" r="4.7" />
          <path d="m12 12 4 4" />
        </svg>
        <span>{{ t.files.explorer.searchFile }}</span>
        <kbd aria-hidden="true">{{ searchShortcut }}</kbd>
      </button>
      <!-- Rechts neben der Suche: „Alle zuklappen“ der Seitenleiste (SidePanel.vue). -->
      <slot name="beside-search" />
    </div>
    <LoadingNotice v-if="!store.complete" class="tree-loading" :label="t.files.explorer.readingFolders" />
  </header>
  <div
    ref="scroller"
    class="scroller"
    @scroll="scrollTop = ($event.target as HTMLElement).scrollTop"
    @wheel.passive="store.endReveal"
    @pointerdown="store.endReveal"
  >
    <!-- So hoch wie alle Zeilen, damit der Rollbalken stimmt. -->
    <div class="all-rows" :style="{ height: `${store.rows.length * ROW_HEIGHT}px` }">
      <ul
        ref="tree"
        role="tree"
        tabindex="0"
        aria-multiselectable="true"
        :aria-label="environmentName"
        :aria-busy="!store.complete"
        :aria-activedescendant="activeDescendant"
        :style="{ top: `${first * ROW_HEIGHT}px` }"
        @keydown="navigate"
      >
        <template v-for="(row, offset) in visible" :key="`${row.kind}:${row.path}`">
          <li
            v-if="row.kind === 'note'"
            class="row note"
            role="none"
            :style="{ height: `${ROW_HEIGHT}px`, '--depth': row.depth }"
          >
            <span class="name">{{ t.files.explorer.note[row.note] }}</span>
          </li>
          <ExplorerEntryRow
            v-else
            :id="`explorer-row-${first + offset}`"
            class="row"
            :class="rowClass(row, first + offset)"
            :aria-selected="isSelected(row)"
            role="treeitem"
            :aria-level="row.depth + 1"
            :aria-posinset="places[first + offset]?.position"
            :aria-setsize="places[first + offset]?.size"
            :aria-expanded="expandedState(row)"
            :aria-disabled="inField(row) || undefined"
            :aria-description="inField(row) ? t.files.explorer.inFieldHint : undefined"
            :title="titleOf(row)"
            :style="{ height: `${ROW_HEIGHT}px`, '--depth': row.depth }"
            :draggable="isDraggable(row)"
            :name="row.name"
            :folder="row.kind === 'folder'"
            :expandable="row.expandable"
            :expanded="row.expanded"
            :link="row.link"
            :in-field="inField(row)"
            @dragstart="dragStarted($event, row)"
            @dragend="drag.fileDragEnded"
            @click="pointed($event, row)"
            @contextmenu.prevent="showMenu(row)"
          />
        </template>
      </ul>
    </div>
  </div>
</template>

<style scoped>
header {
  flex-shrink: 0;
}

.icon {
  flex: none;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* Sieht aus wie das Suchfeld im Session-Baum (SessionTreeSearch.vue). */
.search-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px 12px;
}

.search-trigger {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 35px;
  margin: 0;
  padding: 0 8px;
  color: var(--muted);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.search-trigger:hover {
  border-color: var(--line-hover);
}

.search-trigger:focus-visible {
  border-color: var(--line-accent);
  outline: none;
}

.search-trigger span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.search-trigger kbd {
  flex: none;
  padding: 1px 5px;
  color: var(--muted);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-s);
  font: var(--text-s)/1.5 var(--sans);
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.tree-loading {
  padding: 3px 8px;
  font-size: var(--text-s);
}

.all-rows {
  position: relative;
  overflow: hidden;
}

ul {
  position: absolute;
  right: 8px;
  left: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Die Zeile selbst gestaltet styles/components.css für beide Bäume der Seitenleiste. */
.row:hover {
  background: var(--hover);
}

/* Die Datei in der Vorschau. */
.row.selected {
  --file-glyph-color: var(--accent);
  color: var(--text);
  background: var(--selected);
}

ul:focus-visible:has(.cursor) {
  outline: none;
}

ul:focus-visible .row.cursor {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Auch der Inhalt eines ausgeblendeten Ordners bleibt zurückgenommen. */
.dotfile:not(.selected) {
  --file-glyph-color: var(--hidden);
  color: var(--hidden);
}

.note {
  color: var(--muted);
  font-style: italic;
  cursor: default;
}

/* Unter dem Inhalt des Ordners, nicht unter seinem Pfeil. */
.note .name {
  margin-inline-start: 21px;
}
</style>
