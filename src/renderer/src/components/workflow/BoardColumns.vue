<script setup lang="ts">
/**
 * Die Spalten des Boards mit ihren Karten, nebeneinander und bei Bedarf
 * seitlich rollend. Karten lassen sich zwischen den Spalten ziehen; nur
 * innerhalb dieses Boards, die Marke trägt den Pfad nicht.
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { columnOf, type MoveRefusal } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { phaseAction, statusLabel } from '../../workflow/ticket-words'
import AppIcon from '../ui/AppIcon.vue'
import BoardCard from './BoardCard.vue'
import BoardStageDot from './BoardStageDot.vue'
import {
  canDrop,
  canWorkOn,
  columnInfoText,
  dragRefusal,
  emptyColumnText,
  type BoardColumn
} from '../../workflow/board-view'

const props = defineProps<{ columns: BoardColumn[] }>()
const emit = defineEmits<{ keyMove: [event: KeyboardEvent, ticket: Ticket] }>()
const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const writes = useWorkflowWritesStore()
const t = useMessages()

const columnsEl = ref<HTMLElement>()

/** Neue Tickets landen in der Inbox: Dort lässt sich gleich eins anlegen, solange das Feature läuft. */
const canAdd = computed(() => !!board.feature && !board.feature.sunset)
const addsHere = (column: BoardColumn): boolean => canAdd.value && !column.archive && column.id === board.inboxColumn

/*
 * Was eine Spalte bedeutet: Status, Auffang, was eine Session dort tut. Aufklappbar im Spaltenkopf.
 * Der Zustand liegt im Board, damit er einen Wechsel zur Liste und zurück übersteht.
 */
const infoOpen = defineModel<string | undefined>('infoOpen')
function toggleInfo(column: string): void {
  infoOpen.value = infoOpen.value === column ? undefined : column
}
function infoText(column: string): string {
  const config = board.config
  return config ? columnInfoText(column, config, t.value.workflow.board, statusLabel, phaseAction) : ''
}

/* Ziehen zwischen Spalten. */
const DRAG_TYPE = 'application/x-minimap-ticket'
const dragged = ref<string>()
const over = ref<string>()
const draggedTicket = computed(() => board.featureTickets.find(({ path }) => path === dragged.value))
const draggedFrom = computed(() =>
  draggedTicket.value && board.config ? columnOf(draggedTicket.value, board.config) : undefined
)

function dragStart(event: DragEvent, ticket: Ticket): void {
  if (!event.dataTransfer || !canWorkOn(ticket, board.feature)) return
  dragged.value = ticket.path
  event.dataTransfer.setData(DRAG_TYPE, '1')
  event.dataTransfer.effectAllowed = 'move'
}

/** Warum die gezogene Karte nicht in diese Spalte darf; die Archiv-Spalte nimmt nie etwas. */
const refusalOf = (column: string): MoveRefusal | undefined =>
  dragRefusal(draggedTicket.value, draggedFrom.value, column, board.moveRefusalOf)
const droppable = (column: string): boolean =>
  canDrop(draggedTicket.value, draggedFrom.value, refusalOf(column), column)
const refused = (column: string): boolean => !!refusalOf(column)

const columnClass = (column: BoardColumn): Record<string, boolean> => ({
  over: over.value === column.id,
  droppable: droppable(column.id),
  refused: refused(column.id),
  source: !!dragged.value && column.id === draggedFrom.value,
  archive: column.archive
})

function dragOver(event: DragEvent, column: string): void {
  if (!event.dataTransfer?.types.includes(DRAG_TYPE) || !droppable(column)) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  over.value = column
}

function dragLeave(column: string): void {
  if (over.value === column) over.value = undefined
}

function drop(event: DragEvent, column: string): void {
  const path = dragged.value
  const allowed = droppable(column)
  dragEnd()
  if (!path || !allowed || !event.dataTransfer?.types.includes(DRAG_TYPE)) return
  event.preventDefault()
  void writes.moveTicket(path, column)
}

/** Leere Spalte: beim Ziehen „Hier ablegen“, sonst der Hinweis aufs Ziehen, wo das geht. */
function emptyText(column: string, archive: boolean): string {
  const closed = column === board.config?.mapping.resolved
  return emptyColumnText(
    { droppable: droppable(column), archive, closed, sunset: !!board.feature?.sunset },
    t.value.workflow.board
  )
}

function dragEnd(): void {
  dragged.value = undefined
  over.value = undefined
}

/* „Archiv zeigen“ hängt die Spalte rechts an: Sie rollt ins Bild. */
watch(
  () => navigation.showArchived,
  async (now) => {
    if (!now || navigation.layout !== 'board') return
    await nextTick()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    columnsEl.value
      ?.querySelector('.column.archive')
      ?.scrollIntoView({ inline: 'end', block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }
)

/* Stehen rechts weitere Spalten, blendet der Rand sanft aus: Da kommt noch etwas. */
const moreRight = ref(false)
function measure(): void {
  const el = columnsEl.value
  moreRight.value = !!el && el.scrollLeft + el.clientWidth < el.scrollWidth - 2
}
const resize = new ResizeObserver(measure)
watch(columnsEl, (el, before) => {
  if (before) resize.unobserve(before)
  if (el) resize.observe(el)
  measure()
})
watch(
  () => props.columns.length,
  () => void nextTick(measure)
)
onBeforeUnmount(() => resize.disconnect())
</script>

<template>
  <div
    ref="columnsEl"
    class="columns"
    :class="{ dragging: !!dragged, 'more-right': moreRight }"
    role="group"
    :aria-label="t.workflow.board.columns"
    aria-describedby="board-drag-hint"
    @scroll.passive="measure"
  >
    <span id="board-drag-hint" class="visually-hidden">{{ t.workflow.board.dragHint }}</span>
    <section
      v-for="column in columns"
      :key="column.id"
      class="column"
      :class="columnClass(column)"
      :aria-labelledby="`column-${column.id}`"
      @dragover="dragOver($event, column.id)"
      @dragleave="dragLeave(column.id)"
      @drop="drop($event, column.id)"
    >
      <div class="column-head">
        <BoardStageDot :color="column.color" />
        <h2 :id="`column-${column.id}`">{{ column.title }}</h2>
        <button
          v-if="!column.archive"
          type="button"
          class="icon-button info"
          :aria-label="t.workflow.board.columnInfo(column.title)"
          :title="infoText(column.id)"
          :aria-expanded="infoOpen === column.id"
          :aria-controls="`column-info-${column.id}`"
          @click="toggleInfo(column.id)"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="7" />
            <path d="M10 9v4.5M10 6.5v.01" />
          </svg>
        </button>
        <span class="count">{{ column.cards.length }}</span>
      </div>
      <p v-if="infoOpen === column.id" :id="`column-info-${column.id}`" class="column-info">
        {{ infoText(column.id) }}
      </p>
      <p v-if="refused(column.id)" class="column-refusal">
        <AppIcon name="lock" /> {{ t.workflow.moveRefusal[refusalOf(column.id)!] }}
      </p>
      <div class="cards">
        <BoardCard
          v-for="ticket in column.cards"
          :key="ticket.path"
          :ticket="ticket"
          :dragging="ticket.path === dragged"
          @dragstart="dragStart($event, ticket)"
          @dragend="dragEnd"
          @key-move="(event) => emit('keyMove', event, ticket)"
        />
        <p v-if="!column.cards.length" class="empty">
          {{ emptyText(column.id, column.archive) }}
        </p>
        <button
          v-if="addsHere(column)"
          type="button"
          class="add-ticket"
          :title="t.workflow.board.shortcut(t.workflow.board.newTicket, 'N')"
          @click="workflowDialogs.show({ kind: 'new-ticket' })"
        >
          <AppIcon name="plus" /> {{ t.workflow.board.newTicket }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Spalten: nebeneinander, bei Bedarf seitlich rollend; schmal fast so breit wie das Fenster. */
.columns {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(min(232px, 82cqi), 1fr);
  gap: 12px;
  flex: 1;
  min-height: 0;
  padding: 4px var(--page-x) 16px;
  overflow: auto;
  overscroll-behavior-x: contain;
  scroll-padding-inline: var(--page-x);
  scroll-snap-type: x proximity;
}

/* Rechts geht es weiter: Der Rand blendet aus, statt hart abzuschneiden. */
.columns.more-right {
  mask-image: linear-gradient(to right, black calc(100% - 40px), transparent);
}

.column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  scroll-snap-align: start;
  transition:
    border-color 120ms ease,
    background-color 120ms ease,
    opacity 120ms ease;
}

/* Beim Ziehen: mögliche Ziele gestrichelt, das Ziel unter der Maus deutlich, abgelehnte gedämpft mit Grund. */
.column.refused {
  opacity: 0.6;
}

.column.droppable {
  border-style: dashed;
  border-color: var(--line-accent);
}

.column.over {
  border-style: solid;
  border-color: var(--accent);
  background: var(--accent-bg);
}

.column.archive {
  border-style: dashed;
}

.column-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
  padding: 10px 10px 6px 12px;
}

.column-head h2 {
  min-width: 0;
  margin: 0;
  font-size: var(--text-m);
  font-weight: 650;
  overflow-wrap: anywhere;
}

.column-head .info {
  width: 24px;
  height: 24px;
  color: var(--hidden);
}

.column-head .info[aria-expanded='true'] {
  color: var(--text);
  background: var(--hover);
}

.column-head .info svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
}

/* Anzahl als kleine Marke rechts. */
.count {
  margin-left: auto;
  min-width: 24px;
  padding: 0 6px;
  box-sizing: border-box;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
  line-height: 20px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

.column-info,
.column-refusal {
  margin: 0 12px 6px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.45;
}

.column-refusal {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text);
  font-weight: 600;
}

.column-refusal .ui-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.cards {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding: 4px 8px 8px;
  overflow: auto;
}

/* Neues Ticket in der Inbox: leise unter den Karten, voll erst auf Zeiger oder Fokus. */
.add-ticket {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 10px;
  font: inherit;
  font-size: var(--text-m);
  color: var(--muted);
  text-align: left;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-m);
  cursor: pointer;
  transition:
    color 120ms ease,
    background-color 120ms ease,
    border-color 120ms ease;
}

.add-ticket .ui-icon {
  width: 14px;
  height: 14px;
}

.add-ticket:hover {
  color: var(--text);
  background: var(--hover);
  border-color: var(--line);
}

@media (prefers-reduced-motion: reduce) {
  .add-ticket {
    transition: none;
  }
}

/* Leere Spalte: eine gestrichelte Fläche, die zeigt, wohin Karten kommen. */
.cards > .empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 64px;
  margin: 0;
  padding: 12px;
  color: var(--hidden);
  font-size: var(--text-s);
  text-align: center;
  border: 1px dashed var(--line);
  border-radius: var(--radius-m);
}

.column.droppable .cards > .empty {
  color: var(--accent);
  border-color: var(--line-accent);
}

@media (prefers-reduced-motion: reduce) {
  .column {
    transition: none;
  }
}
</style>
