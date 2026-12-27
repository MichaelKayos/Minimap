<script setup lang="ts">
/** Eine Notiz (app-whiteboards/03): Ziehen oder die Pfeiltasten verschieben sie, Doppelklick oder Enter ändert, Entf löscht sie. */
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { NOTE_SIZE, type Note } from '../../../../shared/whiteboard/board'
import { BOARD_LIMITS } from '../../../../shared/whiteboard/schema'
import { useMessages } from '../../composables/use-i18n'
import { longEnough } from '../../whiteboard/strokes'
import AppIcon from '../ui/AppIcon.vue'

/** `fresh`: Sie entsteht gerade und beginnt mit dem Schreiben. */
const props = defineProps<{ note: Omit<Note, 'id'>; fresh?: boolean }>()
const emit = defineEmits<{ text: [text: string]; move: [x: number, y: number]; remove: [] }>()

const t = useMessages()
const editing = ref(false)
const draft = ref('')
const root = useTemplateRef('root')
const field = useTemplateRef('field')
const offset = ref({ x: 0, y: 0 })
let start: { x: number; y: number } | undefined

async function edit(): Promise<void> {
  // Ein Doppelklick beim Schreiben wählt ein Wort.
  if (editing.value) return
  draft.value = props.note.text
  editing.value = true
  await nextTick()
  field.value?.focus()
}

function commit(): void {
  if (!editing.value) return
  editing.value = false
  emit('text', draft.value.trim())
}

/** Esc beendet nur das Schreiben; die Notiz behält den Fokus. */
async function leave(): Promise<void> {
  commit()
  await nextTick()
  root.value?.focus({ preventScroll: true })
}

function down(event: PointerEvent): void {
  if (editing.value || event.button !== 0) return
  start = { x: event.clientX, y: event.clientY }
  root.value?.setPointerCapture(event.pointerId)
}

function drag(event: PointerEvent): void {
  if (start) offset.value = { x: event.clientX - start.x, y: event.clientY - start.y }
}

/** Je Druck so weit, in CSS-Pixeln. */
const STEP = 10
const STEPS: Partial<Record<string, readonly [x: number, y: number]>> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP]
}

function nudge(event: KeyboardEvent): void {
  const step = STEPS[event.key]
  if (!step || event.ctrlKey || event.metaKey || event.altKey) return
  event.preventDefault()
  emit('move', props.note.x + step[0], props.note.y + step[1])
}

function drop(): void {
  start = undefined
  const { x, y } = offset.value
  offset.value = { x: 0, y: 0 }
  if (longEnough([0, 0, x, y])) emit('move', props.note.x + x, props.note.y + y)
}

onMounted(() => props.fresh && edit())
// Schließt das Whiteboard oder wechselt die Seite beim Schreiben, bleibt das Geschriebene.
onBeforeUnmount(commit)
</script>

<template>
  <div
    ref="root"
    class="note"
    role="group"
    tabindex="0"
    :aria-label="note.text || t.whiteboard.note"
    :style="{
      left: `${note.x + offset.x}px`,
      top: `${note.y + offset.y}px`,
      width: `${NOTE_SIZE.width}px`,
      minHeight: `${NOTE_SIZE.height}px`
    }"
    @pointerdown.stop="down"
    @pointermove="drag"
    @pointerup="drop"
    @pointercancel="drop"
    @dblclick.stop="edit"
    @keydown.self="nudge"
    @keydown.enter.self.prevent="edit"
    @keydown.delete.self.prevent="emit('remove')"
  >
    <textarea
      v-if="editing"
      ref="field"
      v-model="draft"
      :aria-label="t.whiteboard.note"
      :maxlength="BOARD_LIMITS.text"
      spellcheck="false"
      @blur="commit"
      @keydown.esc.prevent="leave"
      @keydown.stop
    ></textarea>
    <template v-else>
      <p>{{ note.text }}</p>
      <button
        type="button"
        class="remove"
        :aria-label="t.whiteboard.deleteNote"
        @pointerdown.stop
        @dblclick.stop
        @click="emit('remove')"
      >
        <AppIcon name="close" />
      </button>
    </template>
  </div>
</template>

<style scoped>
.note {
  position: absolute;
  display: flex;
  box-sizing: border-box;
  max-height: 260px;
  padding: 12px;
  color: var(--note-ink);
  font-size: var(--text-l);
  line-height: 1.35;
  background: var(--note-ground);
  border-radius: var(--radius-s);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.note:active {
  cursor: grabbing;
}

.note:focus-visible,
.note:has(textarea:focus) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

p {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

textarea {
  flex: 1;
  min-width: 0;
  padding: 0;
  color: inherit;
  font: inherit;
  background: transparent;
  border: 0;
  outline: 0;
  resize: none;
  user-select: text;
}

.remove {
  position: absolute;
  top: 4px;
  right: 4px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  color: inherit;
  background: var(--note-ground);
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
  opacity: 0;
}

.note:hover .remove,
.note:focus-within .remove {
  opacity: 1;
}

.remove .ui-icon {
  width: 16px;
  height: 16px;
}
</style>
