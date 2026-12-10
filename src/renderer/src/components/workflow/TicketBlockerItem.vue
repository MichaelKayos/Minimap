<script setup lang="ts">
/**
 * Eine offene Abhängigkeit in den Feldern der Ticket-Details (`TicketFields`):
 * ein Knopf mit Nummer und Titel, der das Ticket öffnet, oder nur die Nummer,
 * wenn es das Ticket nicht gibt.
 */
import { blockerLabel, type Blocker } from '../../../../shared/workflow/board'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ blocker: Blocker }>()
const navigation = useWorkflowNavigationStore()
const t = useMessages()
</script>

<template>
  <li>
    <AppIcon name="lock" />
    <button
      v-if="blocker.ticket"
      type="button"
      class="text-button blocker"
      @click="navigation.openTicket(blocker.ticket.path)"
    >
      <span class="mono">{{ blockerLabel(blocker) }}</span> <span>{{ blocker.ticket.title }}</span>
    </button>
    <span v-else class="muted">{{ t.workflow.ticket.missingTicket(blockerLabel(blocker)) }}</span>
  </li>
</template>

<style scoped>
.muted {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

/* Blocker: neutral, Schloss und Wort tragen die Bedeutung (kein Bernstein: das heißt „braucht dich“). */
.blockers li > .ui-icon {
  margin-top: 3px;
  color: var(--muted);
}

.blocker {
  min-width: 0;
  overflow-wrap: anywhere;
}

.blocker:hover:not(:disabled) span + span {
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
