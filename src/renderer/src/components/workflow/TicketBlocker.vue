<script setup lang="ts">
/**
 * Eine offene Abhängigkeit im Stand eines Tickets (`TicketState`): ein Knopf,
 * der das Ticket öffnet, oder nur das Wort, wenn es das Ticket nicht gibt.
 * Die Regeln für `.blocker` stehen in `TicketState`; sie treffen dieses Element als Wurzel.
 */
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStore } from '../../stores/workflow'

defineProps<{ label: string; ticket?: Ticket | undefined }>()
const workflow = useWorkflowStore()
const t = useMessages()
</script>

<template>
  <button
    v-if="ticket"
    type="button"
    class="blocker"
    :aria-label="t.workflow.board.blockerOpen(label)"
    :title="ticket.title"
    @click="workflow.openTicket(ticket.path)"
  >
    {{ label }}
  </button>
  <span v-else class="blocker missing">{{ label }}</span>
</template>
