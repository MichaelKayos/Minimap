<script setup lang="ts">
/** Eine Notiz: ziehen verschiebt, Doppelklick oder Enter ändert, Entf löscht. Leerer Text löscht sie auch. */
import { nextTick, onMounted, ref, useTemplateRef } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { NOTE_SIZE, type Note } from './board'
import { useTexts } from './texte'

const props = defineProps<{ note: Note; fresh?: boolean }>()
const emit = defineEmits<{ text: [text: string]; move: [x: number, y: number]; remove: [] }>()

const t = useTexts()
const editing = ref(false)
const draft = ref('')
const field = useTemplateRef('field')
const offset = ref({ x: 0, y: 0 })
let start: { x: number; y: number } | undefined

async function edit(): Promise<void> {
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

function down(event: PointerEvent): void {
  if (editing.value || event.button !== 0) return
  start = { x: event.clientX, y: event.clientY }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function drag(event: PointerEvent): void {
  if (start) offset.value = { x: event.clientX - start.x, y: event.clientY - start.y }
}

function drop(): void {
  if (!start) return
  start = undefined
  const { x, y } = offset.value
  offset.value = { x: 0, y: 0 }
  if (x || y) emit('move', props.note.x + x, props.note.y + y)
}

onMounted(() => {
  if (props.fresh) void edit()
})
</script>

<template>
  <div
    class="note"
    role="group"
    tabindex="0"
    :aria-label="note.text || t.note"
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
    @keydown.enter.self.prevent="edit"
    @keydown.delete.self.prevent="emit('remove')"
  >
    <textarea
      v-if="editing"
      ref="field"
      v-model="draft"
      :aria-label="t.note"
      spellcheck="false"
      @blur="commit"
      @keydown.esc.prevent="commit"
      @keydown.stop
    ></textarea>
    <template v-else>
      <p>{{ note.text }}</p>
      <button type="button" class="remove" :aria-label="t.deleteNote" @pointerdown.stop @click="emit('remove')">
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

.note:focus-visible {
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
