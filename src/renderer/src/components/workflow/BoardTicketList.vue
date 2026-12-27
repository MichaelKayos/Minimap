<script setup lang="ts">
/** Die Liste: dieselben Tickets in derselben Reihenfolge wie in den Spalten, die Spalte als Auswahl. */
import { isArchived, isClosed, openBlockers } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useAgentMarksStore } from '../../stores/agent-marks'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import BoardColumnSelect from './BoardColumnSelect.vue'
import BoardDescription from './BoardDescription.vue'
import BoardHints from './BoardHints.vue'
import BoardStageDot from './BoardStageDot.vue'
import BoardTicketNumber from './BoardTicketNumber.vue'
import BoardTicketTitle from './BoardTicketTitle.vue'
import BoardTicketType from './BoardTicketType.vue'
import { canWorkOn, hintsOf, type BoardColumn } from '../../workflow/board-view'
import TicketState from './TicketState.vue'

defineProps<{ rows: { ticket: Ticket; column: BoardColumn }[] }>()
const emit = defineEmits<{ keyMove: [event: KeyboardEvent, ticket: Ticket] }>()
const board = useWorkflowStateStore()
const marks = useAgentMarksStore()
const boardSessions = useWorkflowSessionsStore()
const t = useMessages()

const rowClass = (ticket: Ticket, column: BoardColumn): Record<string, boolean> => ({
  selected: ticket.path === board.ticketPath,
  archive: column.archive,
  done: isClosed(ticket) || isArchived(ticket),
  'needs-you': boardSessions.sessionState(ticket) === 'needs-you'
})
/** Hat die Zeile Hinweise, auch „im Worktree“? Sonst steht kein leerer Rahmen da. */
const hasHints = (ticket: Ticket): boolean => !!ticket.worktree || hintsOf(ticket, t.value.workflow.board).length > 0
/** Verschieben nur, wo sich am Ticket arbeiten lässt, und nie aus dem Archiv. */
const movable = (ticket: Ticket, column: BoardColumn): boolean => canWorkOn(ticket, board.feature) && !column.archive
</script>

<template>
  <table class="ticket-list" :aria-label="t.workflow.board.listLabel">
    <thead>
      <tr>
        <th scope="col" class="number">{{ t.workflow.board.listNumber }}</th>
        <th scope="col" class="title">{{ t.workflow.board.listTitle }}</th>
        <th scope="col" class="type">{{ t.workflow.board.listType }}</th>
        <th scope="col" class="stage">{{ t.workflow.board.listColumn }}</th>
        <th scope="col" class="state-cell">{{ t.workflow.board.listState }}</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="{ ticket, column } in rows"
        :key="ticket.path"
        :class="rowClass(ticket, column)"
        :data-agent-mark="marks.ticket(ticket.path)"
      >
        <td class="number"><BoardTicketNumber :number="ticket.number" /></td>
        <td class="title">
          <BoardTicketType v-if="ticket.type === 'bug'" mark :type="ticket.type" />
          <BoardTicketTitle :ticket="ticket" @keydown="emit('keyMove', $event, ticket)" />
          <BoardDescription v-if="ticket.description" :text="ticket.description" />
          <span v-if="hasHints(ticket)" class="row-hints"><BoardHints :ticket="ticket" /></span>
        </td>
        <td class="type">
          <BoardTicketType :type="ticket.type" />
        </td>
        <td class="stage">
          <span class="column-cell">
            <BoardStageDot :color="column.color" />
            <BoardColumnSelect v-if="movable(ticket, column)" :ticket="ticket" :column="column.id" />
            <span v-else class="column-name">{{ column.title }}</span>
          </span>
        </td>
        <td class="state-cell">
          <div class="row-state">
            <TicketState :ticket="ticket" :blockers="openBlockers(ticket, board.tickets, board.doneInMain)" />
          </div>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.ticket-list {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: var(--text-m);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
}

.ticket-list th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 8px 12px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.ticket-list th:first-child {
  border-top-left-radius: var(--radius-l);
}
.ticket-list th:last-child {
  border-top-right-radius: var(--radius-l);
}

/*
 * Oben ausgerichtet: Bricht ein Titel um, bleiben Nummer, Typ, Spalte und Stand
 * auf seiner ersten Zeile. Jede Zelle hat dafür oben eine 30 px hohe Zeile.
 */
.ticket-list td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}

.ticket-list td.number,
.ticket-list td.type {
  padding-top: 13px;
  line-height: 20px;
}

.ticket-list tbody tr:last-child td {
  border-bottom: 0;
}

.ticket-list tbody tr:last-child td:first-child {
  border-bottom-left-radius: var(--radius-l);
}
.ticket-list tbody tr:last-child td:last-child {
  border-bottom-right-radius: var(--radius-l);
}

.ticket-list tbody tr:hover td {
  background: var(--hover);
}

/* Gewählt: Fläche und ein feiner Rahmen um die ganze Zeile, wie die gewählte Karte. */
.ticket-list tr.selected td,
.ticket-list tbody tr.selected:hover td {
  background: var(--selected);
}

.ticket-list tr.selected {
  outline: 1px solid var(--line-accent);
  outline-offset: -1px;
}

.ticket-list tr.needs-you:not(.selected) td {
  background: var(--amber-bg);
}

.ticket-list tr.needs-you {
  outline: 1px solid var(--amber-line-strong);
  outline-offset: -1px;
}

.ticket-list tr:has(.card-title:focus-visible) td {
  background: var(--hover);
}

.ticket-list .number {
  width: 1%;
  white-space: nowrap;
}

.ticket-list .title {
  min-width: 12em;
}

.ticket-list .title .card-title {
  display: block;
  padding: 5px 0;
  line-height: 20px;
}

.ticket-list .title .card-description {
  margin: 0;
  /* Anders als auf der Karte bricht die Beschreibung um, höchstens zwei Zeilen:
     Eine Zeile ohne Umbruch machte die Tabelle so breit wie der ganze Text. */
  display: -webkit-box;
  white-space: normal;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.row-hints {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 4px;
}

.ticket-list .type,
.ticket-list .stage,
.ticket-list .state-cell {
  width: 1%;
  white-space: nowrap;
}

.ticket-list td.type,
.ticket-list td.stage {
  font-size: var(--text-s);
}

/* Bug-Marke vor dem Titel: nur, wenn die Spalte Typ fehlt. */
.bug-mark {
  display: none;
  align-items: center;
  gap: 4px;
  float: left;
  margin: 6px 8px 0 0;
  font-size: var(--text-s);
  line-height: 18px;
}

.column-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  color: var(--text);
}

/* Schlägt die allgemeine Feldregel in styles/fields.css: kompakt in der Zeile. */
.ticket-list .column-select {
  /* Alle Auswahlen gleich breit, damit die Spalte ruhig steht. */
  inline-size: 100%;
  min-inline-size: 8em;
  max-inline-size: 10.5em;
  min-height: 30px;
  /* Rechts Platz für den Pfeil (styles/fields.css). */
  padding: 2px 26px 2px 6px;
  background-position:
    right 14px center,
    right 8px center;
  font-size: var(--text-s);
  border-radius: var(--radius-m);
}

.row-state {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 30px;
}

/* Mittel: Typ steht nicht in eigener Spalte, der Bug bleibt vor dem Titel. */
@container ticket-list (width < 800px) {
  .ticket-list .type {
    display: none;
  }
  .bug-mark {
    display: inline-flex;
  }
}

/*
 * Schmal: jede Zeile in zwei Zeilen, nichts rollt seitlich. Oben Nummer und
 * Titel, darunter Spalte und Stand, bündig mit dem Titel. Die Kopfzeile bleibt
 * für Screenreader, die Zellen tragen ihre Bedeutung selbst (Auswahl, Wort).
 */
@container ticket-list (width < 600px) {
  .ticket-list,
  .ticket-list tbody {
    display: block;
  }

  .ticket-list {
    overflow: hidden;
  }

  .ticket-list thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .ticket-list tbody tr {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    gap: 4px 12px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--line);
  }

  .ticket-list tbody tr:last-child {
    border-bottom: 0;
  }

  .ticket-list td,
  .ticket-list td.number,
  .ticket-list td.title,
  .ticket-list td.type,
  .ticket-list td.stage,
  .ticket-list td.state-cell {
    display: block;
    width: auto;
    padding: 0;
    border: 0;
  }

  .ticket-list td.number {
    grid-area: 1 / 1;
    padding-top: 5px;
  }

  .ticket-list td.title {
    grid-area: 1 / 2 / auto / -1;
    min-width: 0;
  }

  .ticket-list td.stage {
    grid-area: 2 / 2;
  }

  .ticket-list td.state-cell {
    grid-area: 2 / 3;
    min-width: 0;
    white-space: normal;
  }

  .ticket-list td.type {
    display: none;
  }

  .row-state {
    flex-wrap: wrap;
    gap: 6px 12px;
  }

  .ticket-list .column-select {
    inline-size: 10.5em;
  }

  /* Die Flächen liegen jetzt auf der Zeile; die Zellen ziehen mit. */
  .ticket-list tbody tr:hover {
    background: var(--hover);
  }
  .ticket-list tr:has(.card-title:focus-visible) {
    background: var(--hover);
  }
  .ticket-list tr.needs-you:not(.selected) {
    background: var(--amber-bg);
  }
  .ticket-list tr.selected,
  .ticket-list tbody tr.selected:hover {
    background: var(--selected);
  }
}
</style>
