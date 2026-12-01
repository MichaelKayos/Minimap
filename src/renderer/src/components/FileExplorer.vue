<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { startFileDrag } from '../file-drag'
import { fileIcon } from '../file-icon'
import { entryMention, fileMention } from '../mention'
import { useExplorerStore, type ExplorerRow } from '../stores/explorer'
import { useTerminalsStore } from '../stores/terminals'

/** Der Datei-Baum der Umgebung, nur zum Lesen. */
defineProps<{ environmentName: string }>()

const store = useExplorerStore()
const terminals = useTerminalsStore()

/** Höhe jeder Zeile in Pixeln. */
const ROW_HEIGHT = 22
/** So viele Zeilen zeichnet die App über und unter dem Sichtbaren mit. */
const SPARE_ROWS = 10

const scroller = useTemplateRef('scroller')
const scrollTop = ref(0)
const height = ref(0)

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
    const index = rows.findIndex((row) => row.kind !== 'unreadable' && row.path === path)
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
  () => terminals.previewPath,
  (path) => {
    if (path !== store.revealPath) store.endReveal()
  }
)

let resizes: ResizeObserver | undefined
let stopInsertListening: (() => void) | undefined
onMounted(() => {
  resizes = new ResizeObserver(() => (height.value = scroller.value?.clientHeight ?? 0))
  if (scroller.value) resizes.observe(scroller.value)
  store.follow()
  stopInsertListening = window.minimap.onExplorerInsertChosen(insertChosen)
})
onUnmounted(() => {
  resizes?.disconnect()
  stopInsertListening?.()
})

const linkHints = {
  inside: 'Verweis',
  outside: 'Verweis auf ein Ziel außerhalb der Umgebung',
  broken: 'Verweis ohne Ziel'
}

type EntryRow = Exclude<ExplorerRow, { kind: 'unreadable' }>

/** Was die Zeile beim Ziehen aufs Terminal einfügt. */
function mentionOf(row: EntryRow): string | undefined {
  return entryMention(row.link, row.path)
}

function titleOf(row: EntryRow): string {
  const lines = [row.path]
  if (row.link) lines.push(linkHints[row.link])
  if (fileMention(row.path) === undefined) {
    lines.push('Der Name lässt sich nicht ans Terminal übergeben.')
  }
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
  if (row.expandable) store.toggle(row.path)
  else if (row.kind === 'file') terminals.showFile(row.path)
}

/**
 * Was „In Session einfügen“ für das gerade gezeigte Menü einfügt. Das Menü
 * selbst gibt nur den Pfad zurück, der Text steht nie im Hauptprozess.
 */
let pendingInsert: { path: string; mention: string } | undefined

function showMenu(row: EntryRow): void {
  const mention = mentionOf(row)
  pendingInsert = mention === undefined ? undefined : { path: row.path, mention }
  void window.minimap.showExplorerMenu(
    row.path,
    mention !== undefined && terminals.insertTargetId !== undefined
  )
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
      <h2>EXPLORER</h2>
      <button type="button" aria-label="Datei suchen" title="Datei suchen" @click="terminals.openSearch">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="6.5" cy="6.5" r="4" />
          <path d="M9.5 9.5 14 14" />
        </svg>
      </button>
      <button type="button" aria-label="Alle zuklappen" title="Alle zuklappen" @click="store.collapseAll">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M5 4.5V2.500h8.500V11h-2" />
          <path d="M2.500 5h8.500v8.500H2.500zM4.500 9.250h4.500" />
        </svg>
      </button>
    </div>
    <p class="environment-name" :title="environmentName">{{ environmentName }}</p>
  </header>
  <div
    ref="scroller"
    class="scroller"
    @scroll="scrollTop = ($event.target as HTMLElement).scrollTop"
    @wheel.passive="store.endReveal"
    @pointerdown="store.endReveal"
    @keydown="store.endReveal"
  >
    <!-- So hoch wie alle Zeilen, damit der Rollbalken stimmt. -->
    <div class="all-rows" :style="{ height: `${store.rows.length * ROW_HEIGHT}px` }">
      <ul role="tree" :aria-label="environmentName" :style="{ top: `${first * ROW_HEIGHT}px` }">
        <template v-for="row in visible" :key="`${row.kind}:${row.path}`">
          <li
            v-if="row.kind === 'unreadable'"
            class="row unreadable"
            role="none"
            :style="{ height: `${ROW_HEIGHT}px` }"
          >
            <span v-for="level in row.depth" :key="level" class="guide"></span>
            <span class="name">Ordner nicht lesbar</span>
          </li>
          <li
            v-else
            class="row"
            :class="{
              dotfile: row.name.startsWith('.'),
              selected: row.path === terminals.previewPath
            }"
            :aria-selected="row.path === terminals.previewPath"
            role="treeitem"
            tabindex="0"
            :aria-level="row.depth + 1"
            :aria-expanded="row.expandable ? row.expanded : undefined"
            :title="titleOf(row)"
            :style="{ height: `${ROW_HEIGHT}px` }"
            :draggable="mentionOf(row) !== undefined"
            @dragstart="dragStarted($event, row)"
            @dragend="terminals.fileDragEnded"
            @click="clicked(row)"
            @keydown.enter.prevent="clicked(row)"
            @keydown.space.prevent="clicked(row)"
            @contextmenu.prevent="showMenu(row)"
          >
            <span v-for="level in row.depth" :key="level" class="guide"></span>
            <span v-if="row.kind === 'folder'" class="icon chevron">
              <svg v-if="row.expandable" viewBox="0 0 16 16" aria-hidden="true">
                <path :d="row.expanded ? 'M4 6l4 4 4-4' : 'M6 4l4 4-4 4'" />
              </svg>
            </span>
            <span v-else class="icon" :style="{ color: fileIcon(row.name).color }" aria-hidden="true">
              {{ fileIcon(row.name).label }}
            </span>
            <span class="name">{{ row.name }}</span>
            <span v-if="row.link" class="link" aria-label="Verweis">↗</span>
          </li>
        </template>
      </ul>
    </div>
  </div>
</template>

<style scoped>
header {
  flex-shrink: 0;
}

.heading {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 8px 8px 4px 12px;
}

h2 {
  flex: 1;
  margin: 0;
  font-size: 11px;
  font-weight: 400;
  letter-spacing: 0.04em;
}

button {
  display: flex;
  padding: 3px;
  color: inherit;
  background: none;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}

button:hover {
  background: #3c3c3c;
}

svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
}

.environment-name {
  margin: 0;
  padding: 0 12px 4px;
  overflow: hidden;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  white-space: nowrap;
  text-overflow: ellipsis;
}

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
  right: 0;
  left: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: flex;
  align-items: center;
  padding-left: 8px;
  overflow: hidden;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
}

.row:hover {
  background: #2a2d2e;
}

/* Die Datei in der Vorschau. */
.row.selected {
  background: #37373d;
}

.row:focus-visible {
  outline: 1px solid #007fd4;
  outline-offset: -1px;
}

/* Die Hilfslinie sitzt unter dem Pfeil des Ordners darüber. */
.guide {
  align-self: stretch;
  flex-shrink: 0;
  width: 7px;
  margin-right: 3px;
  border-right: 1px solid #4b4b4b;
}

.icon {
  display: flex;
  flex-shrink: 0;
  justify-content: center;
  align-items: center;
  width: 18px;
  margin-right: 4px;
  font-size: 10px;
  font-weight: 700;
}

.name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.link {
  flex-shrink: 0;
  margin-left: 6px;
  color: #9d9d9d;
  font-size: 11px;
}

/* Name beginnt mit einem Punkt. */
.dotfile .icon,
.dotfile .name {
  opacity: 0.5;
}

.unreadable {
  color: #9d9d9d;
  font-style: italic;
  cursor: default;
}
</style>
