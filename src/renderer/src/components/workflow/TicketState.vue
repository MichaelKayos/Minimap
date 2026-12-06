<script setup lang="ts">
/**
 * Der Stand eines Tickets und sein Knopf für die Session, auf der Karte im Board
 * wie in der Zeile der Liste: archiviert, geschlossen, blockiert, die Session
 * oder der Tracker-Status.
 */
import type { Session } from '../../../../shared/session'
import { canStartSession, isArchived, isClosed } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'
import { statusClass, statusHint, statusWord } from '../../status'
import { canOpen, useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'

defineProps<{
  ticket: Ticket
  /** Die neueste verknüpfte Session, die es noch gibt. */
  session: Session | undefined
  /** Offene Abhängigkeiten. */
  blockers: string[]
  /** Eingestelltes Feature: keine neue Session. */
  sunset: boolean
}>()

const workflow = useWorkflowStore()
const terminals = useTerminalsStore()
const t = useMessages()

function openSession(session: Session): void {
  if (canOpen(session)) terminals.openSession(session)
}
</script>

<template>
  <span v-if="isArchived(ticket)" class="state archived"><AppIcon name="archive" /> {{ t.workflow.board.archived }}</span>
  <span v-else-if="isClosed(ticket)" class="state closed"><AppIcon name="check" /> {{ t.workflow.board.resolved }}</span>
  <span v-else-if="blockers.length" class="state blocked"><AppIcon name="lock" /> {{ t.workflow.board.blocked(blockers) }}</span>
  <span v-else-if="session" class="state session" :class="statusClass(session.status)" :title="statusHint(session.status)">
    <span class="status-dot"></span> {{ statusWord(session.status) }}
  </span>
  <span v-else-if="ticket.status" class="state triage">{{ ticket.status }}</span>
  <span v-else class="state none">{{ t.workflow.board.noStatus }}</span>
  <button
    v-if="!isClosed(ticket) && !isArchived(ticket) && session"
    type="button"
    class="icon-button session-button"
    :aria-label="t.workflow.board.openSession(`#${ticket.number}`)"
    :title="t.workflow.board.openSession(`#${ticket.number}`)"
    @click="openSession(session)"
  >
    <AppIcon name="terminal" />
  </button>
  <button
    v-else-if="!sunset && canStartSession(ticket, workflow.tickets)"
    type="button"
    class="icon-button session-button start"
    :aria-label="t.workflow.board.startSession(`#${ticket.number}`)"
    :title="t.workflow.board.startSession(`#${ticket.number}`)"
    @click="workflow.startSession(ticket.path)"
  >
    <AppIcon name="play" />
  </button>
</template>

<style scoped>
/* Eine Zeile mit Symbol und Wort; die Farbe sagt, wie es um das Ticket steht. */
.state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.state .ui-icon {
  width: 14px;
  height: 14px;
}

.state.closed { color: var(--green); }
.state.blocked { color: var(--amber); }
.state.archived { color: var(--hidden); }

.state.session {
  color: var(--status-color, var(--muted));
  font-weight: 600;
}

.state .status-dot {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: var(--radius-round);
  background: var(--status-color, var(--muted));
}

/* Der Tracker-Status, wie er in der Datei steht: als kleine Marke in Schreibmaschinenschrift. */
.state.triage {
  padding: 0 6px;
  font-family: var(--mono);
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.state.none {
  color: var(--hidden);
  font-style: italic;
}

/* Kleiner als der gemeinsame Knopf, damit Karte und Zeile ruhig bleiben; schlägt `.workflow .icon-button`. */
.workflow .icon-button.session-button {
  width: 26px;
  height: 26px;
  margin-left: auto;
  border-color: var(--line);
}

.workflow .icon-button.session-button .ui-icon {
  width: 14px;
  height: 14px;
}

.workflow .icon-button.session-button:hover:not(:disabled) {
  border-color: var(--line-hover);
}

.workflow .icon-button.session-button.start {
  color: var(--accent);
}
</style>
