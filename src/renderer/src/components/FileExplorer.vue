<script setup lang="ts">
import { api } from '../app/api'
import { useMessages } from '../i18n'
import { measureAfterPaint } from '../performance'
import { shortcutsFor } from '../shortcuts'
import LoadingNotice from './LoadingNotice.vue'
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { startFileDrag } from '../file-drag'
import { entryMention, fileMention, sessionFiles, visibleName } from '../mention'
import { nextFocus, rangeOf } from '../../../shared/explorer-delete'
import { useDeletingStore } from '../stores/deleting'
import { useExplorerStore, type ExplorerRow } from '../stores/explorer'
import { useTerminalsStore } from '../stores/terminals'
import { extendsSelection, treeMove } from '../explorer-keys'
import ExplorerEntryRow from './ExplorerEntryRow.vue'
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

/** Höhe jeder Zeile in Pixeln. */
const ROW_HEIGHT = 28
/** So viele Zeilen zeichnet die App über und unter dem Sichtbaren mit. */
const SPARE_ROWS = 10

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
const orderedSelection = (): string[] => entryPaths.value.filter((path) => selected.value.has(path))
const isSelected = (row: EntryRow): boolean =>
  selected.value.size ? selected.value.has(row.path) : row.path === activeFile.value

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

// Was im Baum nicht mehr zu sehen ist, etwa unter einem zugeklappten Ordner, löscht Entf nicht.
watch(entryPaths, (paths) => {
  if (!selection.value.length) return
  const shown = new Set(paths)
  if (selection.value.every((path) => shown.has(path))) return
  selection.value = selection.value.filter((path) => shown.has(path))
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

/** Ein Eintrag mit Punkt am Anfang oder darin. Die Zeile ist zurückgenommen. */
const HIDDEN_PATH = /(^|\/)\./

/** Die Zeile unter dem Cursor für Screenreader. */
const activeDescendant = computed(() => (cursorIndex.value === undefined ? undefined : `explorer-row-${cursorIndex.value}`))

/** `index`: die Stelle der Zeile im ganzen Baum. */
function rowClass(row: EntryRow, index: number): Record<string, boolean> {
  return { dotfile: HIDDEN_PATH.test(row.path), cursor: cursorIndex.value === index, selected: isSelected(row) }
}

/** Nur Ordner, in die die App hineinsieht, sind auf- oder zugeklappt. */
function expandedState(row: EntryRow): boolean | undefined {
  return row.expandable ? row.expanded : undefined
}

function isDraggable(row: EntryRow): boolean {
  return mentionOf(row) !== undefined
}

function titleOf(row: EntryRow): string {
  const lines = [row.path]
  const texts = t.value.files.explorer
  // Nicht nur die Farbe sagt es: Der Hinweis nennt es auch.
  if (HIDDEN_PATH.test(row.path)) lines.push(texts.hidden)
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
  dragHintSeen()
  // Ein Ordner lässt sich nicht neben das Vollbild ziehen: keine Randzonen.
  if (row.kind === 'file') terminals.fileDragStarted()
}

/** Strg/Cmd-Klick schaltet einen Eintrag um, Umschalt-Klick wählt bis zu ihm. Sonst öffnet der Klick. */
function pointed(event: MouseEvent, row: EntryRow): void {
  const toggle = isMac ? event.metaKey : event.ctrlKey
  if (!toggle && !event.shiftKey) {
    selection.value = []
    anchorPath.value = row.path
    clicked(row)
    return
  }
  tree.value?.focus({ preventScroll: true })
  if (event.shiftKey) {
    const anchor = anchorPath.value ?? cursorPath.value ?? activeFile.value ?? row.path
    anchorPath.value = anchor
    selection.value = rangeOf(entryPaths.value, anchor, row.path)
  } else {
    // Die erste Wahl nimmt den Eintrag mit, auf dem man gerade steht.
    const start = selection.value.length || cursorPath.value === undefined ? selection.value : [cursorPath.value]
    selection.value = start.includes(row.path) ? start.filter((path) => path !== row.path) : [...start, row.path]
    anchorPath.value = row.path
  }
  cursorPath.value = row.path
}

/** Entf: die Auswahl löschen, ohne Auswahl den Eintrag unter dem Cursor. */
function deleteSelection(row: EntryRow): void {
  const targets = selection.value.length ? orderedSelection() : [row.path]
  void deleting.remove(targets)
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

/** So lange nach dem letzten Buchstaben gehört der nächste noch zum selben Wort. */
const TYPE_AHEAD_MS = 700
let typed = ''
let typedAt = -Infinity

/** Wie in jedem Datei-Baum: Wer tippt, springt zum ersten Eintrag mit diesem Anfang. */
function typeAhead(key: string, index: number): void {
  const now = performance.now()
  typed = (now - typedAt > TYPE_AHEAD_MS ? '' : typed) + key.toLocaleLowerCase()
  typedAt = now
  // Derselbe Buchstabe mehrmals springt weiter zum nächsten Eintrag mit ihm.
  const repeated = [...typed].every((character) => character === typed[0])
  const prefix = repeated ? typed[0]! : typed
  const rows = store.rows
  const start = repeated ? index + 1 : index
  for (let step = 0; step < rows.length; step++) {
    const next = (start + step) % rows.length
    const row = rows[next]!
    if (row.kind !== 'note' && visibleName(row.name).toLocaleLowerCase().startsWith(prefix)) {
      moveCursor(next, 1)
      return
    }
  }
}

function typing(): boolean {
  return typed !== '' && performance.now() - typedAt <= TYPE_AHEAD_MS
}

/** Löscht die Taste die Auswahl? Nur im Baum: Eingabefelder und Editor bekommen sie nie. */
function isDeleteKey(event: KeyboardEvent): boolean {
  if (event.altKey || event.shiftKey || event.isComposing) return false
  if (isMac) return event.metaKey && !event.ctrlKey && event.key === 'Backspace'
  return !event.metaKey && !event.ctrlKey && event.key === 'Delete'
}

function navigate(event: KeyboardEvent): void {
  const index = cursorIndex.value
  const row = index === undefined ? undefined : store.rows[index]
  if (isDeleteKey(event)) {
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
  if (!extendsSelection(event.key)) return false
  if (event.shiftKey) {
    anchorPath.value = selection.value.length ? (anchorPath.value ?? row.path) : row.path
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
  const page = Math.max(1, Math.floor(height.value / ROW_HEIGHT) - 1)
  const move = treeMove(event.key, store.rows, index, page)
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
      if (typing()) typeAhead(event.key, index)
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
      typeAhead(event.key, index)
      return true
  }
}

/**
 * Der Hinweis aufs Ziehen steht, bis jemand zum ersten Mal etwas aus dem Baum
 * zieht. Danach weiß er es.
 */
const DRAG_HINT_KEY = 'minimap.explorer.drag-hint-seen'
const showDragHint = ref(readDragHint())

function readDragHint(): boolean {
  try {
    return localStorage.getItem(DRAG_HINT_KEY) === null
  } catch {
    return true
  }
}

function dragHintSeen(): void {
  if (!showDragHint.value) return
  showDragHint.value = false
  try {
    localStorage.setItem(DRAG_HINT_KEY, '1')
  } catch {
    // Dann kommt der Hinweis im nächsten Fenster wieder.
  }
}

/**
 * Was „In Session einfügen“ für das gerade gezeigte Menü einfügt. Das Menü
 * selbst gibt nur den Pfad zurück, der Text steht nie im Hauptprozess.
 */
function showMenu(row: EntryRow): void {
  // Gehört der Eintrag zur Auswahl, gilt „Löschen …“ für die ganze Auswahl,
  // „Neue Session mit Datei…“ für ihre Dateien (session-templates/10).
  const targets = selected.value.has(row.path) ? orderedSelection() : [row.path]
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
            :aria-expanded="expandedState(row)"
            :title="titleOf(row)"
            :style="{ height: `${ROW_HEIGHT}px`, '--depth': row.depth }"
            :draggable="isDraggable(row)"
            :name="row.name"
            :folder="row.kind === 'folder'"
            :expandable="row.expandable"
            :expanded="row.expanded"
            :link="row.link"
            @dragstart="dragStarted($event, row)"
            @dragend="terminals.fileDragEnded"
            @click="pointed($event, row)"
            @contextmenu.prevent="showMenu(row)"
          />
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
