import { computed, ref } from 'vue'
import { columnOf, type MoveRefusal } from '../../../shared/workflow/board'
import type { Feature, Ticket, WorkflowConfig } from '../../../shared/workflow/model'
import { canDrop, canWorkOn, dragRefusal, type BoardColumn } from '../workflow/board-view'

/** Die Marke beim Ziehen; sie trägt den Pfad nicht, gezogen wird nur innerhalb dieses Boards. */
const DRAG_TYPE = 'application/x-minimap-ticket'

/** Was das Ziehen vom Board wissen muss und wohin es schreibt; die Spalten reichen Stores herein. */
interface BoardDragSources {
  tickets: () => readonly Ticket[]
  config: () => WorkflowConfig | undefined
  feature: () => Pick<Feature, 'sunset'> | undefined
  /** Warum ein Ticket nicht in diese Spalte darf (Workflow-Regeln). */
  refusalOf: (ticket: Ticket, column: string) => MoveRefusal | undefined
  move: (path: string, column: string) => Promise<unknown>
}

/**
 * Karten zwischen den Spalten des Boards ziehen (aus BoardColumns.vue gezogen, infrastructure/27): Eine
 * Spalte nimmt die Karte, wenn sie nicht ihre eigene ist und keine Regel sie abweist; die
 * Archiv-Spalte nimmt nie etwas. `columnClass` zeigt Ziel, Abweisung und Herkunft.
 */
export function useBoardDrag(sources: BoardDragSources) {
  const dragged = ref<string>()
  const over = ref<string>()
  const draggedTicket = computed(() => sources.tickets().find(({ path }) => path === dragged.value))
  const draggedFrom = computed(() => {
    const config = sources.config()
    return draggedTicket.value && config ? columnOf(draggedTicket.value, config) : undefined
  })

  /** Warum die gezogene Karte nicht in diese Spalte darf. */
  const refusalOf = (column: string): MoveRefusal | undefined =>
    dragRefusal(draggedTicket.value, draggedFrom.value, column, sources.refusalOf)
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

  function dragStart(event: DragEvent, ticket: Ticket): void {
    if (!event.dataTransfer || !canWorkOn(ticket, sources.feature())) return
    dragged.value = ticket.path
    event.dataTransfer.setData(DRAG_TYPE, '1')
    event.dataTransfer.effectAllowed = 'move'
  }

  function dragOver(event: DragEvent, column: string): void {
    if (!event.dataTransfer?.types.includes(DRAG_TYPE) || !droppable(column)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    over.value = column
  }

  function dragLeave(column: string): void {
    if (over.value === column) over.value = undefined
  }

  function dragEnd(): void {
    dragged.value = undefined
    over.value = undefined
  }

  function drop(event: DragEvent, column: string): void {
    const path = dragged.value
    const allowed = droppable(column)
    dragEnd()
    if (!path || !allowed || !event.dataTransfer?.types.includes(DRAG_TYPE)) return
    event.preventDefault()
    void sources.move(path, column)
  }

  return { dragged, refusalOf, droppable, refused, columnClass, dragStart, dragOver, dragLeave, dragEnd, drop }
}
