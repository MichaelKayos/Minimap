<script setup lang="ts">
import { api } from '../app/api'
import { useMessages } from '../i18n'
import { measureAfterPaint } from '../performance'
import { shortcutsFor } from '../shortcuts'
import LoadingNotice from './LoadingNotice.vue'
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { startFileDrag } from '../file-drag'
import {
  isDeleteKey,
  isMoveKey,
  leftTarget,
  nextSelectable,
  pageSize,
  pageTarget,
  rightTarget,
  scrollTopToShow,
  TypeAhead
} from '../explorer-navigation'
import {
  anchorWhenExtending,
  clickOutcome,
  cursorRowIndex,
  deleteTargets,
  dragHintDue,
  firstRendered,
  inTreeOrder,
  isHighlighted,
  isHiddenPath,
  menuTargets,
  rememberDragHint,
  renderedCount,
  revealScrollTop,
  ROW_HEIGHT,
  rowTitle,
  stillShown
} from '../explorer-view'
import { entryMention, sessionFiles, visibleName } from '../mention'
import { nextFocus, rangeOf } from '../../../shared/explorer-delete'
import { useDeletingStore } from '../stores/deleting'
import { useExplorerStore, type ExplorerRow } from '../stores/explorer'
import { useTerminalsStore } from '../stores/terminals'
import FileGlyph from './FileGlyph.vue'

/** Der Datei-Baum der Umgebung, nur zum Lesen. */
defineProps<{ environmentName: string }>()
const emit = defineEmits<{ 'open-file': [path: string] }>()

const store = useExplorerStore()
const terminals = useTerminalsStore()
const deleting = useDeletingStore()
const t = useMessages()
/** macOS wählt mit Cmd einzeln dazu und löscht mit Cmd+Rücktaste, die anderen mit Strg und Entf. */
const isMac = api.host.id === 'darwin'
const searchShortcut = shortcutsFor(api.host).command('fileSearch')
const activeFile = computed(() => terminals.primaryHasKeys ? terminals.previewPath : terminals.secondPath)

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
watch(
  activeFile,
  (path) => {
    if (path !== undefined) cursorPath.value = path
    if (path !== store.revealPath) store.endReveal()
  }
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

const titleOf = (row: EntryRow): string => rowTitle(row, t.value.files.explorer)

function dragStarted(event: DragEvent, row: EntryRow): void {
  const mention = mentionOf(row)
  if (mention === undefined || !event.dataTransfer) return
  startFileDrag(event.dataTransfer, mention, row.path, row.kind)
  dragHintSeen()
  // Ein Ordner lässt sich nicht neben das Vollbild ziehen: keine Randzonen.
  if (row.kind === 'file') terminals.fileDragStarted()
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

function navigate(event: KeyboardEvent): void {
  const index = cursorIndex.value
  const row = index === undefined ? undefined : store.rows[index]
  if (isDeleteKey(event, isMac)) {
    event.preventDefault()
    if (!event.repeat && row && row.kind !== 'note') deleteSelection(row)
    return
  }
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
  if (index === undefined || !row || row.kind === 'note') return
  const page = pageSize(height.value, ROW_HEIGHT)
  const extending = event.shiftKey && isMoveKey(event.key)
  if (extending) anchorPath.value = anchorWhenExtending(selection.value, anchorPath.value, row.path)
  else if (isMoveKey(event.key)) {
    selection.value = []
    anchorPath.value = undefined
  }

  switch (event.key) {
    case 'PageDown':
    case 'PageUp': {
      const target = pageTarget(event.key, store.rows, index, page)
      if (target !== undefined) moveCursor(target, 1)
      break
    }
    case 'ArrowDown':
      moveCursor(index + 1, 1)
      break
    case 'ArrowUp':
      moveCursor(index - 1, -1)
      break
    case 'Home':
      moveCursor(0, 1)
      break
    case 'End':
      moveCursor(store.rows.length - 1, -1)
      break
    case 'ArrowRight': {
      const target = rightTarget(store.rows, index)
      if (target === 'open') clicked(row)
      else if (target !== undefined) moveCursor(target, 1)
      break
    }
    case 'ArrowLeft': {
      const target = leftTarget(store.rows, index)
      if (target === 'close') clicked(row)
      else if (target !== undefined) moveCursor(target, -1)
      break
    }
    case ' ':
      // Mitten im Tippen gehört das Leerzeichen zum Namen.
      if (typeAhead.typing()) jumpByTyping(event.key, index)
      else if (!event.repeat) clicked(row)
      break
    case 'Enter':
      if (!event.repeat) clicked(row)
      break
    case 'ContextMenu':
    case 'F10':
      if (event.key === 'F10' && !event.shiftKey) return
      showMenu(row)
      break
    case 'Escape':
      if (!selection.value.length) return
      selection.value = []
      break
    default:
      if ([...event.key].length !== 1) return
      jumpByTyping(event.key, index)
  }
  if (extending && anchorPath.value !== undefined && cursorPath.value !== undefined) {
    selection.value = rangeOf(entryPaths.value, anchorPath.value, cursorPath.value)
  }
  event.preventDefault()
  store.endReveal()
}

/**
 * Der Hinweis aufs Ziehen steht, bis jemand zum ersten Mal etwas aus dem Baum
 * zieht. Danach weiß er es.
 */
const showDragHint = ref(dragHintDue())

function dragHintSeen(): void {
  if (!showDragHint.value) return
  showDragHint.value = false
  rememberDragHint()
}

/**
 * Was „In Session einfügen“ für das gerade gezeigte Menü einfügt. Das Menü
 * selbst gibt nur den Pfad zurück, der Text steht nie im Hauptprozess.
 */
function showMenu(row: EntryRow): void {
  // Gehört der Eintrag zur Auswahl, gilt „Löschen …“ für die ganze Auswahl,
  // „Neue Session mit Datei…“ für ihre Dateien (session-templates/10).
  const targets = menuTargets(selected.value, orderedSelection(), row.path)
  const selectedRows = store.rows.filter((entry): entry is EntryRow => entry.kind !== 'note' && selected.value.has(entry.path))
  terminals.showEntryMenu(row.path, mentionOf(row), row.kind === 'file', {
    targets,
    sessionFiles: sessionFiles(row, selectedRows)
  })
}
</script>

<template>
  <header>
    <div class="heading">
      <h2>{{ t.files.explorer.title }}</h2>
      <button class="collapse" type="button" :aria-label="t.files.explorer.collapseAll" :title="t.files.explorer.collapseAll" @click="store.collapseAll">
        <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M6 4h9a1 1 0 0 1 1 1v9M4 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm2 5h4" />
        </svg>
      </button>
    </div>
    <button class="search-trigger" type="button" :aria-label="t.files.explorer.searchFile" :title="t.files.explorer.searchFileShortcut(searchShortcut)" @click="terminals.openSearch">
      <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="8.5" cy="8.5" r="4.7" />
        <path d="m12 12 4 4" />
      </svg>
      <span>{{ t.files.explorer.searchFile }}</span>
      <kbd aria-hidden="true">{{ searchShortcut }}</kbd>
    </button>
    <p class="environment-name" :title="environmentName">
      <FileGlyph :name="environmentName" folder expanded />
      <bdi class="name">{{ environmentName }}</bdi>
    </p>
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
        :aria-activedescendant="cursorIndex === undefined ? undefined : `explorer-row-${cursorIndex}`"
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
          <li
            v-else
            :id="`explorer-row-${first + offset}`"
            class="row"
            :class="{
              dotfile: isHiddenPath(row.path),
              cursor: cursorIndex === first + offset,
              selected: isSelected(row)
            }"
            :aria-selected="isSelected(row)"
            role="treeitem"
            :aria-level="row.depth + 1"
            :aria-expanded="row.expandable ? row.expanded : undefined"
            :title="titleOf(row)"
            :style="{ height: `${ROW_HEIGHT}px`, '--depth': row.depth }"
            :draggable="mentionOf(row) !== undefined"
            @dragstart="dragStarted($event, row)"
            @dragend="terminals.fileDragEnded"
            @click="pointed($event, row)"
            @contextmenu.prevent="showMenu(row)"
          >
            <span class="disclosure" aria-hidden="true">
              <svg v-if="row.expandable" class="icon" viewBox="0 0 20 20">
                <path :d="row.expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5'" />
              </svg>
            </span>
            <FileGlyph :name="row.name" :folder="row.kind === 'folder'" :expanded="row.expanded" />
            <bdi class="name">{{ visibleName(row.name) }}</bdi>
            <svg v-if="row.link" class="icon link" viewBox="0 0 20 20" :aria-label="t.files.explorer.link" role="img">
              <path d="M6 14 14 6M7 6h7v7" />
            </svg>
          </li>
        </template>
      </ul>
    </div>
  </div>
  <footer v-if="showDragHint || $slots['folder-action']" class="explorer-footer">
    <p v-if="showDragHint" class="drag-hint">
      <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M4 4h7M4 7.5h5M4 11h3M11 10l5 2.2-2.2.8-.8 2.2L11 10Z" />
      </svg>
      <span>{{ t.files.explorer.dragHint }}</span>
    </p>
    <div v-if="$slots['folder-action']" class="folder-action">
      <slot name="folder-action" />
    </div>
  </footer>
</template>

<style scoped>
header {
  flex-shrink: 0;
  padding-top: 12px;
}

.heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 13px 10px 17px;
}

h2 {
  margin: 0;
  font-size: var(--text-m);
  font-weight: 670;
}

.collapse {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  background: none;
  border: 0;
  border-radius: var(--radius-m);
  color: var(--muted);
  cursor: pointer;
}

.collapse:hover {
  color: var(--text);
  background: var(--hover);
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

.search-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: calc(100% - 24px);
  min-width: 0;
  min-height: 35px;
  margin: 0 12px 12px;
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
  color: var(--text);
  border-color: var(--line-hover);
}

.search-trigger span {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.search-trigger kbd {
  flex: none;
  margin-left: auto;
  padding: 1px 5px;
  color: var(--muted);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-s);
  font: var(--text-s)/1.5 var(--sans);
}

/* Seltene Handgriffe für das ganze Feld unten; oben bleiben Suche und Baum. */
.explorer-footer {
  flex-shrink: 0;
  display: grid;
  gap: 6px;
  padding: 10px 12px 8px;
  border-top: 1px solid var(--line);
}

.drag-hint {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  /* Bündig mit dem Symbol im Knopf darunter. */
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.4;
}

.drag-hint .icon {
  margin-top: 1px;
}

.folder-action {
  display: flex;
}

.environment-name {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  min-height: 28px;
  margin: 0;
  padding: 0 15px 3px;
  color: var(--text);
  font-size: var(--text-m);
  font-weight: 680;
  white-space: nowrap;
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

.row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 7px 0 min(calc(7px + var(--depth) * 13px), 56%);
  overflow: hidden;
  color: var(--text);
  border-radius: var(--radius-s);
  font-size: var(--text-m);
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
}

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

.disclosure {
  display: grid;
  place-items: center;
  flex: none;
  width: 12px;
  color: var(--hidden);
}

.disclosure .icon,
.link {
  width: 12px;
  height: 12px;
}

.name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.link {
  margin-left: auto;
  color: var(--muted);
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
