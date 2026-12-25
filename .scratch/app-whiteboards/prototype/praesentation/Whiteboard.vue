<script setup lang="ts">
/**
 * Die Zeichenfläche unter der Titelzeile, durchsichtig über der App oder leer (`blank`). Mit Stift und Pfeil gehören ihr
 * Maus und Tasten, die App darunter ist `inert`. Mit dem Laserpointer über der App bleibt die App bedienbar (`through`):
 * Klicks, Scrollen und Tasten gehen an sie, die Fläche zeigt nur den Punkt und die Zeichnung der Seite.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useDomEvent } from '@src/renderer/src/composables/use-dom-event'
import { useOverlay } from '@src/renderer/src/composables/use-overlay'
import { useWindowKey } from '@src/renderer/src/composables/use-window-key'
import {
  emptyBoard,
  INKS,
  isEmpty,
  longEnough,
  newId,
  STROKE_WIDTH,
  strokePath,
  type Board,
  type Note,
  type Tool
} from './board'
import { useTexts } from './texte'
import WhiteboardLaser from './WhiteboardLaser.vue'
import WhiteboardNote from './WhiteboardNote.vue'
import WhiteboardToolbar from './WhiteboardToolbar.vue'

const props = defineProps<{
  blank: boolean
  /** Ob es einen Ordner zum Speichern gibt. */
  storable: boolean
  /** Der Schlüssel der Seite darunter; wechselt sie, zeigt die Fläche deren Whiteboard. */
  page: string
  saved: boolean
  /** Es gibt schon eine Datei: Auch ein geleertes Whiteboard lässt sich speichern. */
  stored: boolean
  name: string | undefined
  startTool: Tool
  /** Nur für den Zustand „Laserpointer“: wo der Punkt ohne Maus steht. */
  startPoint?: { x: number; y: number } | undefined
}>()
const board = defineModel<Board>('board', { required: true })
const emit = defineEmits<{ open: []; save: []; close: [] }>()

const t = useTexts()
const tool = ref<Tool>(props.startTool)
const color = ref<string>(props.blank ? INKS[0] : INKS[3])
const history = shallowRef<Board[]>([])
const live = ref<number[]>()
const point = ref(props.startPoint)
/** Die neue Notiz steht erst auf dem Board, wenn sie Text hat. */
const fresh = ref<Note>()
const surface = useTemplateRef('surface')
const through = computed(() => !props.blank && tool.value === 'laser')
const savable = computed(() => props.storable && !props.saved && (props.stored || !isEmpty(board.value)))

watch(
  () => props.page,
  () => {
    history.value = []
    live.value = undefined
    fresh.value = undefined
  }
)

const livePath = computed(() =>
  live.value && tool.value !== 'laser' ? strokePath({ tool: tool.value, points: live.value }) : undefined
)

function change(next: Board): void {
  history.value = [...history.value, board.value]
  board.value = next
}

function undo(): void {
  const before = history.value.at(-1)
  if (!before) return
  history.value = history.value.slice(0, -1)
  board.value = before
}

function place(event: MouseEvent): { x: number; y: number } {
  const box = surface.value?.getBoundingClientRect()
  return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) }
}

function down(event: PointerEvent): void {
  if (event.button !== 0 || tool.value === 'laser') return
  surface.value?.setPointerCapture(event.pointerId)
  const { x, y } = place(event)
  live.value = [x, y]
}

/** Der Laserpunkt folgt der Maus über der App wie über der Fläche, nicht über Titelzeile und Leiste. */
function follow(event: PointerEvent): void {
  if (tool.value !== 'laser') return
  const at = place(event)
  const onTools = event.target instanceof Element && !!event.target.closest('.tools')
  point.value = at.y < 0 || onTools ? undefined : at
}
useDomEvent('window', 'pointermove', follow, { capture: true })

function move(event: PointerEvent): void {
  if (!live.value) return
  const at = place(event)
  // Der Pfeil kennt nur Anfang und Ende.
  live.value = tool.value === 'arrow' ? [...live.value.slice(0, 2), at.x, at.y] : [...live.value, at.x, at.y]
}

function up(): void {
  const points = live.value
  live.value = undefined
  if (!points || tool.value === 'laser' || !longEnough(points)) return
  change({
    ...board.value,
    strokes: [...board.value.strokes, { id: newId(), tool: tool.value, points, color: color.value }]
  })
}

function addNote(event: MouseEvent): void {
  live.value = undefined
  fresh.value = { id: newId(), ...place(event), text: '' }
}

function finishNote(text: string): void {
  const note = fresh.value
  fresh.value = undefined
  if (note && text) change({ ...board.value, notes: [...board.value.notes, { ...note, text }] })
}

function patchNote(id: string, patch: Partial<Note>): void {
  const old = board.value.notes.find((note) => note.id === id)
  if (!old || patch.text === old.text) return
  change({ ...board.value, notes: board.value.notes.map((note) => (note.id === id ? { ...note, ...patch } : note)) })
}

const removeNote = (id: string): void =>
  change({ ...board.value, notes: board.value.notes.filter((note) => note.id !== id) })

const KEYS: Record<string, Tool> = { l: 'laser', p: 'pen', a: 'arrow' }
function onKey(event: KeyboardEvent): void {
  // Beim Schreiben einer Notiz gehören die Tasten ihr.
  if (event.target instanceof HTMLTextAreaElement) return
  const key = event.key.toLowerCase()
  const mod = event.ctrlKey || event.metaKey
  const picked = mod ? undefined : KEYS[key]
  if (key === 'escape') {
    if (live.value) live.value = undefined
    else emit('close')
  } else if (mod && key === 'z') undo()
  else if (mod && key === 's' && props.storable) {
    if (savable.value) emit('save')
  } else if (picked) tool.value = picked
  else return
  event.preventDefault()
  event.stopPropagation()
}
const overlay = useOverlay('dialog', () => !through.value)
useWindowKey(onKey, { owner: overlay, capture: true })
/** Der Fokus steht in der Fläche oder ihrer Leiste, nicht in der App. */
const focused = (): boolean => !!surface.value?.contains(document.activeElement)
useWindowKey(
  (event) => {
    if (through.value && focused()) onKey(event)
  },
  { capture: true }
)

const below = document.querySelector<HTMLElement>('.app-view')
const before = document.activeElement
const block = (on: boolean): void => {
  if (below) below.inert = on
}
watch(through, async (now) => {
  block(!now)
  await nextTick()
  if (!now && !focused()) surface.value?.focus({ preventScroll: true })
})
onMounted(() => {
  block(!through.value)
  surface.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => {
  block(false)
  if (focused() && before instanceof HTMLElement) before.focus({ preventScroll: true })
})
</script>

<template>
  <section
    ref="surface"
    class="whiteboard"
    :class="{ blank, through, pointing: tool === 'laser' }"
    :aria-label="blank ? t.board : t.overApp"
    tabindex="-1"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="live = undefined"
    @dblclick="addNote"
  >
    <WhiteboardNote
      v-for="note in board.notes"
      :key="note.id"
      :note="note"
      @text="(text) => (text ? patchNote(note.id, { text }) : removeNote(note.id))"
      @move="(x, y) => patchNote(note.id, { x, y })"
      @remove="removeNote(note.id)"
    />
    <WhiteboardNote v-if="fresh" :key="fresh.id" :note="fresh" fresh @text="finishNote" />
    <!-- Striche liegen über den Notizen, nehmen aber keine Klicks. -->
    <svg class="strokes" aria-hidden="true">
      <path
        v-for="stroke in board.strokes"
        :key="stroke.id"
        :d="strokePath(stroke)"
        :stroke="stroke.color"
        :stroke-width="STROKE_WIDTH"
      />
      <path v-if="livePath" :d="livePath" :stroke="color" :stroke-width="STROKE_WIDTH" />
    </svg>
    <WhiteboardLaser v-if="tool === 'laser'" :point="point" />
    <WhiteboardToolbar
      v-model:tool="tool"
      v-model:color="color"
      :storable="storable"
      :empty="isEmpty(board)"
      :undoable="history.length > 0"
      :saved="saved"
      :savable="savable"
      :name="name"
      @undo="undo"
      @clear="change(emptyBoard())"
      @open="emit('open')"
      @save="emit('save')"
      @close="emit('close')"
    />
  </section>
</template>

<style scoped>
.whiteboard {
  /* Neue Tokens, beim Bau nach styles/tokens.css. */
  --note-ground: #f3e3b3;
  --note-ink: #2a2417;
  --laser: #ff3b47;
  --laser-edge: #ffd9db;

  position: fixed;
  inset: var(--title-bar-height) 0 0;
  z-index: 100;
  overflow: hidden;
  outline: 0;
  cursor: crosshair;
  touch-action: none;
}

/* Der Rahmen zeigt, dass die App darunter gerade nicht reagiert. */
.whiteboard:not(.blank, .through) {
  outline: 1px solid var(--line-accent);
  outline-offset: -1px;
}

.whiteboard.through,
.whiteboard.through :deep(.note) {
  pointer-events: none;
}

.whiteboard.through :deep(.tools) {
  pointer-events: auto;
}

.whiteboard.blank {
  background: var(--base);
}

.whiteboard.pointing {
  cursor: none;
}

.strokes {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.strokes path {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
