<script setup lang="ts">
/**
 * Eine Karte im Board. Karten, deren Session dich braucht, tragen den gelben
 * Rahmen der Kachel. Ziehen behandelt die Spalte (`dragstart`/`dragend` fallen
 * auf die Karte durch), Alt+←/→ auf dem Titel das Board (`keyMove`).
 */
import { computed } from 'vue'
import { isArchived, isClosed, openBlockers } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useAgentMarksStore } from '../../stores/agent-marks'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import RemoteClaim from '../autopilot/RemoteClaim.vue'
import { useAutopilotStore } from '../../stores/autopilot'
import BoardDescription from './BoardDescription.vue'
import BoardHints from './BoardHints.vue'
import BoardTicketNumber from './BoardTicketNumber.vue'
import BoardTicketTitle from './BoardTicketTitle.vue'
import BoardTicketType from './BoardTicketType.vue'
import { canWorkOn, showKind as showKindOf } from '../../workflow/board-view'
import TicketState from './TicketState.vue'

const props = defineProps<{ ticket: Ticket; dragging: boolean }>()
const emit = defineEmits<{ keyMove: [event: KeyboardEvent] }>()
const board = useWorkflowStateStore()
const marks = useAgentMarksStore()
const autopilot = useAutopilotStore()
const remote = computed(() => autopilot.view?.remote?.find((entry) => entry.ticket === props.ticket.path))
const boardSessions = useWorkflowSessionsStore()

const workable = computed(() => canWorkOn(props.ticket, board.feature))
const cardClass = computed(() => ({
  selected: props.ticket.path === board.ticketPath,
  dragging: props.dragging,
  done: isClosed(props.ticket) || isArchived(props.ticket),
  'needs-you': boardSessions.sessionState(props.ticket) === 'needs-you'
}))
/** Der Typ steht nur, wenn er nicht der übliche ist: „Bau-Ticket“ auf jeder Karte sagt nichts. */
const showKind = computed(() => showKindOf(props.ticket))
const blockers = computed(() => openBlockers(props.ticket, board.tickets, board.doneInMain))
</script>

<template>
  <article class="card" :class="cardClass" :draggable="workable" :data-agent-mark="marks.ticket(ticket.path)">
    <div class="card-top">
      <BoardTicketNumber :number="ticket.number" />
      <BoardHints :ticket="ticket" />
      <span class="card-top-end">
        <BoardTicketType v-if="showKind" :type="ticket.type" />
        <svg v-if="workable" class="grip" viewBox="0 0 12 12" aria-hidden="true">
          <circle cx="4" cy="2.5" r="1" />
          <circle cx="8" cy="2.5" r="1" />
          <circle cx="4" cy="6" r="1" />
          <circle cx="8" cy="6" r="1" />
          <circle cx="4" cy="9.5" r="1" />
          <circle cx="8" cy="9.5" r="1" />
        </svg>
      </span>
    </div>
    <h3>
      <BoardTicketTitle :ticket="ticket" @keydown="emit('keyMove', $event)" />
    </h3>
    <BoardDescription v-if="ticket.description" :text="ticket.description" :title="ticket.description" />
    <RemoteClaim v-if="remote" :claim="remote" label />
    <div class="card-footer">
      <TicketState :ticket="ticket" :blockers="blockers" />
    </div>
  </article>
</template>

<style scoped>
/* Karte. */
.card {
  container: card / inline-size;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 4px;
  min-width: 0;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  transition:
    border-color 120ms ease,
    background-color 120ms ease;
}

.card:hover {
  border-color: var(--line-hover);
}

.card[draggable='true'] {
  cursor: grab;
}

.card[draggable='true']:active {
  cursor: grabbing;
}

/* Fokus auf dem Titel zeigt die ganze Karte. */
.card:has(.card-title:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.card.selected {
  background: var(--selected);
  border-color: var(--line-accent);
}

/* Die Session braucht dich: wie die Kachel, warmer Grund und gelber Rahmen, dazu das Wort. */
.card.needs-you {
  background: var(--amber-bg);
  border-color: var(--amber-line-strong);
}

/* Auf dem getönten Grund reicht `hidden` nicht für 4.5:1. */
.card.selected .card-top :deep(.hint),
.card.needs-you .card-top :deep(.hint) {
  color: var(--muted);
}

.card.needs-you.selected {
  background: var(--selected);
}

.card.dragging {
  opacity: 0.45;
  border-style: dashed;
}

.card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  min-height: 20px;
  color: var(--muted);
  font-size: var(--text-s);
}

.card-top-end {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

/* Anfasser: erst bei Zeiger oder Fokus, damit Karten in Ruhe ruhig bleiben. */
.grip {
  width: 12px;
  height: 12px;
  fill: var(--hidden);
  opacity: 0;
  transition: opacity 120ms ease;
}

.card:hover .grip,
.card:focus-within .grip {
  opacity: 1;
}

.card h3 {
  margin: 0;
  font-size: var(--text-m);
  line-height: 1.4;
}

.card-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 30px;
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

/*
 * In einer üblichen Spalte passen Wort und Start nicht nebeneinander: Dann steht das
 * Wort oben und der Start darunter über die ganze Breite, statt rechts nachzurutschen.
 */
@container card (max-width: 320px) {
  .card-footer :deep(.state-actions) {
    flex: 1 1 100%;
    justify-content: flex-end;
    margin-left: 0;
  }

  .card-footer :deep(.state-actions .template-split) {
    flex: 1;
  }

  .card-footer :deep(.state-actions .template-split > .main) {
    flex: 1;
    min-width: 0;
  }
}

.card.needs-you .card-footer {
  border-top-color: var(--amber-line);
}

@media (prefers-reduced-motion: reduce) {
  .card,
  .grip {
    transition: none;
  }
}

@media (forced-colors: active) {
  .grip {
    fill: CanvasText;
  }
}
</style>
