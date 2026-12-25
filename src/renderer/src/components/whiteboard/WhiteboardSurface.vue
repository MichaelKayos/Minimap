<script setup lang="ts">
/**
 * Die Fläche des Whiteboards unter der Titelzeile (app-whiteboards/02): durchsichtig über der App mit der Zeichnung der
 * gezeigten Seite, oder leer und deckend (app-whiteboards/05). Mit Stift und Pfeil gehören ihr Maus und Tasten, die App
 * darunter ist `inert` (`App.vue`). Mit dem Laserpointer (app-whiteboards/04) gehen Maus und Tasten durch sie hindurch
 * an die App; die leere Fläche behält sie.
 */
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch
} from 'vue'
import {
  emptyBoard,
  INKS,
  isEmpty,
  NOTE_SIZE,
  QUICK_STYLE,
  withStroke,
  type Board,
  type QuickTool
} from '../../../../shared/whiteboard/board'
import type { Stroke } from '../../../../shared/whiteboard/stroke'
import { useMessages } from '../../composables/use-i18n'
import { useWhiteboardDrawing } from '../../composables/use-whiteboard-drawing'
import type { WhiteboardStorage } from '../../composables/use-whiteboard-files'
import { useWhiteboardKeys } from '../../composables/use-whiteboard-keys'
import { useWhiteboardStore } from '../../stores/whiteboard'
import type { WhiteboardAction } from '../../whiteboard/keys'
import { extended, longEnough, type Point } from '../../whiteboard/strokes'
import { isTypingTarget } from '../../util/typing-target'
import WhiteboardLaser from './WhiteboardLaser.vue'
import WhiteboardNotes from './WhiteboardNotes.vue'
import WhiteboardStroke from './WhiteboardStroke.vue'
import WhiteboardToolbar from './WhiteboardToolbar.vue'

const { page, storage, editor, locked } = defineProps<{
  page: string
  storage?: WhiteboardStorage | undefined
  /** Ob sich das Whiteboard im Editor öffnen lässt. */
  editor: boolean
  /** Solange der Editor öffnet, nimmt die Fläche nichts an: Was jetzt noch dazukäme, stünde nicht in der Datei. */
  locked: boolean
}>()
const emit = defineEmits<{ open: []; save: []; edit: []; close: [] }>()

const t = useMessages()
const store = useWhiteboardStore()
const surface = useTemplateRef('surface')
const notes = useTemplateRef('notes')
const color = ref<string>(INKS.red)
watch(
  () => store.blank,
  (blank) => (color.value = blank ? INKS.white : INKS.red),
  { immediate: true }
)
/** Der Strich, der gerade entsteht. */
const live = shallowRef<Omit<Stroke, 'id'> & { tool: QuickTool }>()

const { board, change, undo, undoable } = useWhiteboardDrawing(() => page)
const pointing = computed(() => store.tool === 'laser')

const drop = (): void => {
  live.value = undefined
}
watch([() => page, () => store.tool], drop, { flush: 'sync' })

function place(event: MouseEvent): Point {
  const box = surface.value?.getBoundingClientRect()
  return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) }
}

function start(event: PointerEvent): void {
  if (locked || event.button !== 0 || store.tool === 'laser') return
  surface.value?.setPointerCapture(event.pointerId)
  const { x, y } = place(event)
  live.value = { tool: store.tool, points: [x, y], color: color.value, ...QUICK_STYLE }
}

function move(event: PointerEvent): void {
  const stroke = live.value
  if (stroke) live.value = { ...stroke, points: extended(stroke.tool, stroke.points, place(event)) }
}

function finish(): void {
  const stroke = live.value
  drop()
  if (stroke && longEnough(stroke.points)) change(withStroke(board.value, stroke))
}

/** Eine neue Notiz ohne Maus: in der Mitte, versetzt, wenn dort schon eine liegt. */
function addInMiddle(): void {
  const { width, height } = surface.value!.getBoundingClientRect()
  let [x, y] = [(width - NOTE_SIZE.width) / 2, (height - NOTE_SIZE.height) / 2]
  while (board.value.notes.some((note) => note.x === x && note.y === y)) [x, y] = [x + 24, y + 24]
  notes.value?.add({ x, y })
}

/** Was auf einer Seite beim Wechsel noch im Feld einer Notiz stand, kommt erst danach an und gehört ihr. */
const changeOn = (next: Board, at: string): void => (at === page ? change(next) : store.draw(at, next))

const ACTIONS: { [K in WhiteboardAction['kind']]: (action: Extract<WhiteboardAction, { kind: K }>) => void } = {
  // Esc bricht zuerst den Strich ab, den die Maus gerade zieht.
  close: () => (live.value ? drop() : emit('close')),
  undo,
  save: () => storage && emit('save'),
  note: () => !pointing.value && addInMiddle(),
  tool: ({ tool }) => (store.tool = tool)
}

const focus = (): void => surface.value?.focus({ preventScroll: true })
const focused = (): boolean => !!surface.value?.contains(document.activeElement)
useWhiteboardKeys((action) => !locked && (ACTIONS[action.kind] as (action: WhiteboardAction) => void)(action), {
  blocking: () => store.blocking,
  focused
})
// Mit dem Werkzeug wechselt, wer Tasten bekommt: Der Fokus bleibt nicht in der gesperrten App oder auf einer Notiz.
watch([() => store.blocking, pointing], async () => {
  await nextTick()
  if (!focused() || document.activeElement?.closest('[role="group"]')) focus()
})

function commitNote(): void {
  const active = document.activeElement
  if (active instanceof HTMLElement && focused() && isTypingTarget(active)) active.blur()
}
/** Ist das Element mit dem Fokus weg oder gesperrt, geht er in die Fläche: Sonst hätte ihn nichts. */
function keepFocus(): void {
  const active = document.activeElement
  if (!active || active === document.body || active.matches(':disabled')) focus()
}
defineExpose({ commitNote, keepFocus })

let returning = false
onMounted(focus)
onBeforeUnmount(() => (returning = focused()))
onUnmounted(() => returning && store.returnFocus())
</script>

<template>
  <section
    ref="surface"
    class="whiteboard"
    :class="{ through: !store.blocking, blank: store.blank, pointing }"
    :aria-label="store.blank ? t.whiteboard.board : t.whiteboard.overApp"
    tabindex="-1"
    :inert="locked"
    @pointerdown="start"
    @pointermove="move"
    @pointerup="finish"
    @pointercancel="drop"
    @dblclick="!pointing && notes?.add(place($event))"
  >
    <WhiteboardNotes
      ref="notes"
      :key="page"
      :board="board"
      :page="page"
      :inert="pointing"
      @change="changeOn"
      @focus-lost="focus"
    />
    <!-- Striche liegen über den Notizen, nehmen aber keine Klicks. -->
    <svg class="strokes" aria-hidden="true">
      <WhiteboardStroke v-for="stroke in board.strokes" :key="stroke.id" :stroke="stroke" />
      <WhiteboardStroke v-if="live" :stroke="live" />
    </svg>
    <WhiteboardLaser v-if="pointing" />
    <WhiteboardToolbar
      v-model:tool="store.tool"
      v-model:color="color"
      :empty="isEmpty(board)"
      :undoable="undoable"
      :storage="storage"
      :editor="editor"
      @undo="undo"
      @clear="change(emptyBoard)"
      @open="emit('open')"
      @save="emit('save')"
      @edit="emit('edit')"
      @close="emit('close')"
      @focus-lost="focus"
    />
  </section>
</template>

<style scoped>
.whiteboard {
  position: fixed;
  inset: var(--title-bar-height) 0 0;
  z-index: 100;
  overflow: hidden;
  /* Der Rahmen zeigt, dass die App darunter gerade nicht reagiert. */
  outline: 1px solid var(--line-accent);
  outline-offset: -1px;
  cursor: crosshair;
  touch-action: none;
}

.whiteboard.blank {
  background: var(--base);
  outline: 0;
}

.whiteboard.pointing {
  cursor: none;
}

/* Klicks und Rad gehen an die App, nur die Leiste nimmt sie. */
.whiteboard.through {
  outline: 0;
  pointer-events: none;
}

.whiteboard.through .tools {
  pointer-events: auto;
}

.strokes {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
