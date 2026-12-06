<script setup lang="ts">
/** Der Rücksprung von einer Session zu ihrem Ticket im Board. Ohne verknüpftes Ticket nichts. */
import { computed } from 'vue'
import { ticketOfSession } from '../../../../shared/workflow/board'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'

const props = defineProps<{ sessionId: string | undefined }>()

const workflow = useWorkflowStore()
const t = useMessages()
const ticket = computed(() => (props.sessionId ? ticketOfSession(workflow.tickets, props.sessionId) : undefined))
</script>

<template>
  <button
    v-if="ticket && sessionId"
    type="button"
    class="ticket-link"
    :title="t.workflow.session.ticket(`#${ticket.number}`, ticket.title)"
    :aria-label="t.workflow.session.openTicket(`#${ticket.number}`)"
    @click.stop="workflow.openTicketOfSession(sessionId)"
  >
    <AppIcon name="board" /> <span>#{{ ticket.number }}</span>
  </button>
</template>

<style scoped>
.ticket-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 4px;
  font: inherit;
  font-size: var(--text-s);
  color: var(--muted);
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  cursor: pointer;
}

.ticket-link:hover {
  color: var(--accent);
  border-color: var(--line-hover);
}
</style>
