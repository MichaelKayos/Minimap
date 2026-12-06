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
import { statusClass, statusWord } from '../../status'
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
  <span v-if="isArchived(ticket)" class="state"><AppIcon name="archive" /> {{ t.workflow.board.archived }}</span>
  <span v-else-if="isClosed(ticket)" class="state closed"><AppIcon name="check" /> {{ t.workflow.board.resolved }}</span>
  <span v-else-if="blockers.length" class="state blocked"><AppIcon name="lock" /> {{ t.workflow.board.blocked(blockers) }}</span>
  <span v-else-if="session" class="state" :class="statusClass(session.status)">
    <span class="status-dot"></span> {{ statusWord(session.status) }}
  </span>
  <span v-else class="state">{{ ticket.status || t.workflow.board.noStatus }}</span>
  <button
    v-if="!isClosed(ticket) && !isArchived(ticket) && session"
    type="button"
    class="icon-button"
    :aria-label="t.workflow.board.openSession(`#${ticket.number}`)"
    :title="t.workflow.board.openSession(`#${ticket.number}`)"
    @click="openSession(session)"
  >
    <AppIcon name="terminal" />
  </button>
  <button
    v-else-if="!sunset && canStartSession(ticket, workflow.tickets)"
    type="button"
    class="icon-button"
    :aria-label="t.workflow.board.startSession(`#${ticket.number}`)"
    :title="t.workflow.board.startSession(`#${ticket.number}`)"
    @click="workflow.startSession(ticket.path)"
  >
    <AppIcon name="play" />
  </button>
</template>

<style scoped>
.state {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.state.closed { color: var(--green); }
.state.blocked { color: var(--amber); }

.state .status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--status-color, var(--muted));
}
</style>
