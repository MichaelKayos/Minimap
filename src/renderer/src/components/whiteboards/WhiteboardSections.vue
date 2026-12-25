<script setup lang="ts">
/**
 * Die Kacheln der Whiteboard-Übersicht in ihren Abschnitten (whiteboards/05): Angeheftete vorn, darunter die übrigen;
 * ohne Angeheftete ein Abschnitt ohne Überschrift. Ziehen ordnet innerhalb eines Abschnitts um und gilt nur für die
 * gezeigte Ansicht.
 */
import { computed, ref, useTemplateRef } from 'vue'
import type { WhiteboardLibrary, WhiteboardScope } from '../../../../shared/contract/whiteboard-library'
import { useMessages } from '../../composables/use-i18n'
import { useWhiteboardPriority } from '../../composables/use-whiteboard-priority'
import AppIcon from '../ui/AppIcon.vue'
import WhiteboardTile from './WhiteboardTile.vue'

type Board = WhiteboardLibrary['boards'][number] & { folder?: string }

const props = defineProps<{
  scope: WhiteboardScope
  boards: readonly Board[]
  /** Der Name der Liste, wenn sie keine Überschrift hat: der Titel der Ansicht. */
  label: string
  /** Die Gruppe einer Kachel als Wort. */
  groupOf: (board: Board) => string
}>()
const emit = defineEmits<{ open: [board: Board]; menu: [board: Board, event: MouseEvent] }>()

const t = useMessages()
const priority = useWhiteboardPriority()
const grid = useTemplateRef<HTMLElement>('grid')

/** Die Abschnitte der Kacheln: mit Angehefteten zwei mit Überschrift, sonst einer ohne. */
const sections = computed(() => {
  const { pinned, rest } = priority.arrange(props.boards)
  const words = t.value.whiteboards.priority
  if (!pinned.length) return [{ key: 'rest', heading: undefined, boards: rest }]
  return [
    { key: 'pinned', heading: words.section(words.pinned, pinned.length), boards: pinned },
    ...(rest.length ? [{ key: 'rest', heading: words.section(words.others, rest.length), boards: rest }] : [])
  ]
})

/** Ziehen: die gezogene Kachel und die, auf der sie gerade liegt; nur im selben Abschnitt. */
const dragged = ref<string>()
const over = ref<string>()
const sameSection = (a: string, b: string): boolean => a !== b && priority.isPinned(a) === priority.isPinned(b)

function dragStart(board: Board, event: DragEvent): void {
  dragged.value = board.id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', board.name)
  }
}

function dragOver(board: Board, event: DragEvent): void {
  if (dragged.value === undefined || !sameSection(dragged.value, board.id)) return
  event.preventDefault()
  over.value = board.id
}

function drop(board: Board): void {
  const id = dragged.value
  dragEnd()
  if (id !== undefined && sameSection(id, board.id)) priority.moveTo(id, board.id)
}

function dragEnd(): void {
  dragged.value = undefined
  over.value = undefined
}

/** Der Fokus auf die Kachel eines Boards, etwa nach der Rückkehr aus dem Editor. */
function focusBoard(id: string | undefined): void {
  const tile = [...(grid.value?.querySelectorAll<HTMLElement>('.board-tile') ?? [])].find(
    (element) => element.dataset['id'] === id
  )
  tile?.querySelector<HTMLElement>('.tile-open')?.focus()
}

defineExpose({ focusBoard })
</script>

<template>
  <div ref="grid" class="board-sections">
    <section v-for="part in sections" :key="part.key" class="board-section">
      <h2 v-if="part.heading" class="board-section-head">
        <AppIcon v-if="part.key === 'pinned'" name="pin" class="small" />{{ part.heading }}
      </h2>
      <div class="board-grid" :aria-label="part.heading ?? label" role="list">
        <div
          v-for="board in part.boards"
          :key="board.id"
          role="listitem"
          @contextmenu.prevent="emit('menu', board, $event)"
          @dragstart="dragStart(board, $event)"
          @dragover="dragOver(board, $event)"
          @drop.prevent="drop(board)"
          @dragend="dragEnd"
        >
          <WhiteboardTile
            :scope="scope"
            :board="board"
            :group="groupOf(board)"
            :pinned="priority.isPinned(board.id)"
            :class="{ dragging: dragged === board.id, 'drop-target': over === board.id }"
            @open="emit('open', board)"
            @pin="void priority.toggle(board.id)"
          />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.board-sections {
  display: grid;
  gap: 18px;
}

.board-section-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.board-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(224px, 100%), 1fr));
  gap: 14px;
}
</style>
