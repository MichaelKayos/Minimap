<script setup lang="ts">
/**
 * Die Notizen eines Whiteboards (app-whiteboards/03). Eine neue kommt erst mit Text auf das Whiteboard; ohne Text bleibt
 * keine stehen. Je Seite eine eigene Instanz: Was beim Wechsel noch im Feld steht, gehört zu `page`.
 */
import { onBeforeUpdate, onUpdated, shallowRef, useTemplateRef } from 'vue'
import { withNote, withNoteChange, withoutNote, type Board, type Note } from '../../../../shared/whiteboard/board'
import type { Point } from '../../whiteboard/strokes'
import WhiteboardNote from './WhiteboardNote.vue'

const props = defineProps<{ board: Board; page: string }>()
/** `focusLost`: Das Element mit dem Fokus ist verschwunden. */
const emit = defineEmits<{ change: [board: Board, page: string]; focusLost: [] }>()

const root = useTemplateRef('root')
const fresh = shallowRef<Point>()

const change = (board: Board): void => emit('change', board, props.page)
const remove = (note: Note): void => change(withoutNote(props.board, note.id))

function place(text: string): void {
  const at = fresh.value
  fresh.value = undefined
  if (at && text) change(withNote(props.board, { ...at, text }))
}

function write(note: Note, text: string): void {
  if (!text) remove(note)
  else if (text !== note.text) change(withNoteChange(props.board, note.id, { text }))
}

let focused = false
onBeforeUpdate(() => (focused = !!root.value?.contains(document.activeElement)))
onUpdated(() => {
  if (focused && !root.value?.contains(document.activeElement)) emit('focusLost')
})

defineExpose({ add: (at: Point) => (fresh.value = at) })
</script>

<template>
  <div ref="root">
    <WhiteboardNote
      v-for="note in board.notes"
      :key="note.id"
      :note="note"
      @text="write(note, $event)"
      @move="(x, y) => change(withNoteChange(board, note.id, { x, y }))"
      @remove="remove(note)"
    />
    <WhiteboardNote v-if="fresh" :note="{ ...fresh, text: '' }" fresh @text="place" />
  </div>
</template>
