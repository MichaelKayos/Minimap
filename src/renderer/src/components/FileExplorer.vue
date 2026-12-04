<script setup lang="ts">
import { api } from '../app/api'
import { useMessages } from '../i18n'
import { measureAfterPaint } from '../performance'
import { shortcutsFor } from '../shortcuts'
import LoadingNotice from './LoadingNotice.vue'
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { startFileDrag } from '../file-drag'
import { entryMention, fileMention, visibleName } from '../mention'
import { useExplorerStore, type ExplorerRow } from '../stores/explorer'
import { useTerminalsStore } from '../stores/terminals'
import FileGlyph from './FileGlyph.vue'

/** Der Datei-Baum der Umgebung, nur zum Lesen. */
defineProps<{ environmentName: string }>()
const emit = defineEmits<{ 'open-file': [path: string] }>()

const store = useExplorerStore()
const terminals = useTerminalsStore()
const t = useMessages()
const searchShortcut = shortcutsFor(api.host).label('P')
const activeFile = computed(() => terminals.primaryHasKeys ? terminals.previewPath : terminals.secondPath)

/** Höhe jeder Zeile in Pixeln. */
const ROW_HEIGHT = 28
/** So viele Zeilen zeichnet die App über und unter dem Sichtbaren mit. */
const SPARE_ROWS = 10

const scroller = useTemplateRef('scroller')
const tree = useTemplateRef('tree')
const scrollTop = ref(0)
const height = ref(0)
const cursorPath = ref<string>()

// Nur die sichtbaren Zeilen entstehen im Dokument: Ein Ordner wie
// `node_modules` hat leicht Tausende.
const first = computed(() => {
  // Nach dem Zuklappen kann die alte Stelle hinter dem Ende liegen.
  const last = Math.max(0, store.rows.length - Math.ceil(height.value / ROW_HEIGHT))
  return Math.max(0, Math.min(Math.floor(scrollTop.value / ROW_HEIGHT), last) - SPARE_ROWS)
})
const visible = computed(() =>
  store.rows.slice(first.value, first.value + Math.ceil(height.value / ROW_HEIGHT) + 2 * SPARE_ROWS)
)

// Der Baum behält den Fokus beim Scrollen, auch wenn dabei einzelne Zeilen ersetzt werden.
const cursorIndex = computed(() => {
  const start = Math.max(0, Math.floor(scrollTop.value / ROW_HEIGHT) - first.value)
  const end = Math.ceil((scrollTop.value + height.value) / ROW_HEIGHT) - first.value
  const inView = visible.value.slice(start, end)
  const path = cursorPath.value ?? activeFile.value
  const preferred = inView.findIndex((row) => row.kind !== 'note' && row.path === path)
  const offset = preferred < 0 ? inView.findIndex((row) => row.kind !== 'note') : preferred
  return offset < 0 ? undefined : first.value + start + offset
})

// Wird der Baum kürzer, schiebt der Browser die Stelle nach oben, ohne das
// immer zu melden.
watch(
  () => store.rows.length,
  () => (scrollTop.value = scroller.value?.scrollTop ?? 0),
  { flush: 'post' }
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
    const top = index * ROW_HEIGHT
    const above = top < element.scrollTop
    if (above || top + ROW_HEIGHT > element.scrollTop + element.clientHeight) {
      element.scrollTop = top - (element.clientHeight - ROW_HEIGHT) / 2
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
let stopInsertListening: (() => void) | undefined
onMounted(() => {
  resizes = new ResizeObserver(() => (height.value = scroller.value?.clientHeight ?? 0))
  if (scroller.value) resizes.observe(scroller.value)
  store.follow()
  stopInsertListening = window.minimap.explorer.onInsertChosen(insertChosen)
})
onUnmounted(() => {
  resizes?.disconnect()
  stopInsertListening?.()
})

type EntryRow = Exclude<ExplorerRow, { kind: 'note' }>

/** Was die Zeile beim Ziehen aufs Terminal einfügt. */
function mentionOf(row: EntryRow): string | undefined {
  return entryMention(row.link, row.path)
}

function titleOf(row: EntryRow): string {
  const lines = [row.path]
  const texts = t.value.files.explorer
  if (row.link) {
    lines.push({ inside: texts.link, outside: texts.linkOutside, broken: texts.linkBroken }[row.link])
  }
  if (fileMention(row.path) === undefined) lines.push(texts.noMention)
  return lines.join('\n')
}

function dragStarted(event: DragEvent, row: EntryRow): void {
  const mention = mentionOf(row)
  if (mention === undefined || !event.dataTransfer) return
  startFileDrag(event.dataTransfer, mention, row.path, row.kind)
  // Ein Ordner lässt sich nicht neben das Vollbild ziehen: keine Randzonen.
  if (row.kind === 'file') terminals.fileDragStarted()
}

function clicked(row: EntryRow): void {
  cursorPath.value = row.path
  tree.value?.focus({ preventScroll: true })
  if (row.expandable) {
    measureAfterPaint('minimap.explorer.toggle-folder')
    store.toggle(row.path)
  } else if (row.kind === 'file') {
    measureAfterPaint('minimap.explorer.open-file')
    terminals.showFile(row.path)
    emit('open-file', row.path)
  }
}

function moveCursor(index: number, step: number): void {
  const element = scroller.value
  if (!element) return
  const rows = store.rows
  for (let next = index; next >= 0 && next < rows.length; next += step) {
    const row = rows[next]!
    if (row.kind === 'note') continue
    cursorPath.value = row.path
    const top = next * ROW_HEIGHT
    element.scrollTop = Math.max(top + ROW_HEIGHT - element.clientHeight, Math.min(top, element.scrollTop))
    scrollTop.value = element.scrollTop
    return
  }
}

function navigate(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
  const index = cursorIndex.value
  const row = index === undefined ? undefined : store.rows[index]
  if (index === undefined || !row || row.kind === 'note') return

  switch (event.key) {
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
    case 'ArrowRight':
      if (row.expandable && !row.expanded) clicked(row)
      else if (store.rows[index + 1]?.depth === row.depth + 1 &&
        store.rows[index + 1]?.kind !== 'note') moveCursor(index + 1, 1)
      break
    case 'ArrowLeft':
      if (row.expandable && row.expanded) clicked(row)
      else if (row.depth > 0) {
        const parent = row.path.slice(0, row.path.lastIndexOf('/'))
        moveCursor(store.rows.findIndex((entry) => entry.path === parent), -1)
      }
      break
    case 'Enter':
    case ' ':
      if (!event.repeat) clicked(row)
      break
    case 'ContextMenu':
    case 'F10':
      if (event.key === 'F10' && !event.shiftKey) return
      showMenu(row)
      break
    default:
      return
  }
  event.preventDefault()
  store.endReveal()
}

/**
 * Was „In Session einfügen“ für das gerade gezeigte Menü einfügt. Das Menü
 * selbst gibt nur den Pfad zurück, der Text steht nie im Hauptprozess.
 */
let pendingInsert: { path: string; mention: string } | undefined

function showMenu(row: EntryRow): void {
  const mention = mentionOf(row)
  pendingInsert = mention === undefined ? undefined : { path: row.path, mention }
  void window.minimap.explorer.showMenu({
    path: row.path,
    canInsert: mention !== undefined && terminals.insertTargetId !== undefined
  })
}

/** Dieselbe Prüfung wie beim Ziehen: Beim Wählen kann das Terminal schon weg sein. */
function insertChosen(path: string): void {
  if (pendingInsert?.path !== path) return
  const { mention } = pendingInsert
  pendingInsert = undefined
  terminals.insertText(`${mention} `)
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
    <div v-if="$slots['folder-action']" class="folder-action">
      <slot name="folder-action" />
    </div>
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
              dotfile: /(^|\/)\./.test(row.path),
              cursor: cursorIndex === first + offset,
              selected: row.path === activeFile
            }"
            :aria-selected="row.path === activeFile"
            role="treeitem"
            :aria-level="row.depth + 1"
            :aria-expanded="row.expandable ? row.expanded : undefined"
            :title="titleOf(row)"
            :style="{ height: `${ROW_HEIGHT}px`, '--depth': row.depth }"
            :draggable="mentionOf(row) !== undefined"
            @dragstart="dragStarted($event, row)"
            @dragend="terminals.fileDragEnded"
            @click="clicked(row)"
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
  font-size: 13px;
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
  border-radius: 6px;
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
  border-radius: 7px;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.search-trigger:hover {
  color: var(--text);
  border-color: #53647d;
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
  border: 1px solid #3b4656;
  border-radius: 4px;
  font: 11px/1.5 var(--sans);
}

.folder-action {
  padding: 0 12px 7px;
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
  font-size: 12.5px;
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
  font-size: 12px;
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
  color: #c7d0de;
  border-radius: 5px;
  font-size: 12.5px;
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
