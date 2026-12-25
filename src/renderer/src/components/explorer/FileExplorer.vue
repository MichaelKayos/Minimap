<script setup lang="ts">
import { api } from '../../app/api'
import { useExplorerKeys, type EntryRow } from '../../composables/use-explorer-keys'
import { explorerPointer } from '../../explorer/explorer-pointer'
import { useExplorerSelection } from '../../composables/use-explorer-selection'
import { useExplorerViewport } from '../../composables/use-explorer-viewport'
import { useMessages } from '../../composables/use-i18n'
import { computed, nextTick, onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import { isHighlighted, isHiddenPath, ROW_HEIGHT, rowTitle } from '../../explorer/explorer-view'
import { entryMention } from '../../terminal/mention'
import { isWithin } from '../../../../shared/explorer-delete'
import { useDeletingStore } from '../../stores/deleting'
import { useExplorerStore } from '../../stores/explorer'
import { useAgentMarksStore } from '../../stores/agent-marks'
import { useStartReportStore } from '../../stores/start-report'
import { useDragStore } from '../../stores/drag'
import { useEntryMenuStore } from '../../stores/entry-menu'
import { useViewStore } from '../../stores/view'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useViewOpenStore } from '../../stores/view-open'
import { siblingPlaces } from '../../explorer/explorer-keys'
import ExplorerEntryRow from './ExplorerEntryRow.vue'
import ExplorerHeader from './ExplorerHeader.vue'

/** Der Datei-Baum der Umgebung, nur zum Lesen. */
defineProps<{ environmentName: string }>()
const emit = defineEmits<{ 'open-file': [path: string] }>()

import { useImportDrop } from '../../composables/use-import-drop'
import { folderOf } from '../../outside-import/selection'
import { useImportStore } from '../../stores/outside-import'
const imports = useImportStore()
const incoming = useImportDrop()
const store = useExplorerStore()
const startReport = useStartReportStore()
const drag = useDragStore()
const entryMenu = useEntryMenuStore()
const mainView = useViewStore()
const mainViewOpen = useViewOpenStore()
const mainViewTabs = useViewTabsStore()
const deleting = useDeletingStore()
const marks = useAgentMarksStore()
const t = useMessages()
/** macOS wählt mit Cmd einzeln dazu und löscht mit Cmd+Rücktaste, die anderen mit Strg und Entf. */
const isMac = api.host.id === 'darwin'
const activeFile = computed(() => mainView.activeFile)

const scroller = useTemplateRef('scroller')
const tree = useTemplateRef('tree')
/** Stelle und Zahl der Geschwister je Zeile, aus dem ganzen Baum und nicht aus dem Ausschnitt. */
const places = computed(() => siblingPlaces(store.rows))
/** Die Pfade aller Einträge in der Reihenfolge des Baums. */
const entryPaths = computed(() => store.rows.flatMap((row) => (row.kind === 'note' ? [] : [row.path])))
const choice = useExplorerSelection(entryPaths)
const { selection, anchorPath, selected } = choice
const isSelected = (row: EntryRow): boolean => isHighlighted(selected.value, activeFile.value, row.path)
const viewport = useExplorerViewport({
  rows: () => store.rows,
  scroller: () => scroller.value,
  active: () => activeFile.value,
  reveal: () => store.revealPath,
  complete: () => store.complete,
  endReveal: () => store.endReveal()
})
const { scrollTop, cursorPath, first, visible, cursorIndex, activeDescendant } = viewport
const { clicked, pointed, dragStarted } = explorerPointer(
  {
    isMac,
    selection,
    anchorPath,
    cursorPath,
    active: () => activeFile.value,
    entryPaths: () => entryPaths.value,
    inField,
    mention: mentionOf
  },
  {
    focusTree: () => tree.value?.focus({ preventScroll: true }),
    toggle: (path) => store.toggle(path),
    showFile: (path) => mainViewOpen.showAlone({ kind: 'file', path }),
    opened: (path) => emit('open-file', path),
    startFileDrag: drag.marks.startFileDrag,
    fileDragStarted: (path) => drag.fileDragStarted(path)
  }
)
/**
 * Ein Mittelklick auf eine Datei öffnet sie in einem neuen Tab (app-rahmen/92). Mod+Klick bleibt hier Auswahl
 * (`explorerPointer`), darum nur der Mittelklick und „In neuem Tab öffnen“ im Menü.
 */
function middleClicked(event: MouseEvent, row: { path: string; kind: 'file' | 'folder' }): void {
  if (event.button !== 1 || row.kind !== 'file') return
  event.preventDefault()
  void mainViewTabs.openInNewTab({ content: { kind: 'file', path: row.path } })
}
const { navigate, showMenu } = useExplorerKeys(viewport, choice, {
  rows: () => store.rows,
  entryPaths: () => entryPaths.value,
  isMac,
  open: clicked,
  mention: mentionOf,
  inField,
  remove: (targets) => void deleting.remove(targets),
  showEntryMenu: (...args) => entryMenu.showEntryMenu(...args),
  endReveal: () => store.endReveal(),
  deleting: () => deleting.current,
  refocus: () => {
    const focused = document.activeElement
    if (!focused || focused === document.body || focused === tree.value) tree.value?.focus({ preventScroll: true })
  }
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
  if (!imports.state) void imports.refresh()
  resizes = new ResizeObserver(viewport.measure)
  if (scroller.value) resizes.observe(scroller.value)
})
onUnmounted(() => {
  resizes?.disconnect()
})

/** Was die Zeile beim Ziehen aufs Terminal einfügt. */
function mentionOf(row: EntryRow): string | undefined {
  return entryMention(row.link, row.path)
}

/** Die Datei steht schon in einem Feld: Sie bleibt dort, ein Klick macht das Feld aktiv. */
function inField(row: EntryRow): boolean {
  return row.kind === 'file' && mainViewTabs.filesInPanes.has(row.path)
}

const titleOf = (row: EntryRow): string => rowTitle(row, t.value.files.explorer)

/** Der Eintrag oder sein Ordner wird gerade gelöscht. */
const isDeleting = (row: EntryRow): boolean => deleting.inProgress.some((target) => isWithin(row.path, target))

/** `index`: die Stelle der Zeile im ganzen Baum. */
function rowClass(row: EntryRow, index: number): Record<string, boolean> {
  return {
    dotfile: isHiddenPath(row.path),
    cursor: cursorIndex.value === index,
    selected: isSelected(row),
    deleting: isDeleting(row)
  }
}

/** Nur Ordner, in die die App hineinsieht, sind auf- oder zugeklappt. */
const expandedState = (row: EntryRow): boolean | undefined => (row.expandable ? row.expanded : undefined)
const isDraggable = (row: EntryRow): boolean => mentionOf(row) !== undefined

/** Der Fokus in den Baum, etwa wenn das Ribbon Dateien wählt (`SidePanel.vue`). */
defineExpose({ focusTree: () => tree.value?.focus() })
</script>

<template>
  <ExplorerHeader />
  <div
    ref="scroller"
    @dragover="incoming.over"
    @drop="incoming.receive($event, '')"
    @paste="incoming.receive($event, '')"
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
        :aria-busy="!store.complete || deleting.inProgress.length > 0"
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
            :aria-description="inField(row) ? t.files.explorer.inFieldHint : undefined"
            :title="titleOf(row)"
            :data-agent-mark="marks.file(row.path)"
            :style="{ height: `${ROW_HEIGHT}px`, '--depth': row.depth }"
            :draggable="isDraggable(row)"
            :name="row.name"
            :folder="row.kind === 'folder'"
            :expandable="row.expandable"
            :expanded="row.expanded"
            :link="row.link"
            :in-field="inField(row)"
            :origin="imports.origins.get(row.path)?.source"
            :deleting="isDeleting(row)"
            :aria-busy="isDeleting(row) ? 'true' : undefined"
            @drop="incoming.receive($event, folderOf(row.path, row.kind === 'folder'))"
            @dragstart="dragStarted($event, row)"
            @dragend="drag.fileDragEnded"
            @click="pointed($event, row)"
            @auxclick="middleClicked($event, row)"
            @contextmenu.prevent="showMenu(row)"
          />
        </template>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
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
