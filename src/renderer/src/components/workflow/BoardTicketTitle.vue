<script setup lang="ts">
/**
 * Der Titel einer Karte oder Zeile: Ein Klick öffnet das Ticket. Alt+←/→
 * verschiebt es; die Taste behandelt das Board (`keydown` fällt auf den Knopf durch).
 */
import { computed } from 'vue'
import { commandKeys } from '../../../../shared/commands'
import { ariaKeys } from '../../../../shared/command-keys'
import type { Ticket } from '../../../../shared/workflow/model'
import { api } from '../../app/api'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { canWorkOn } from '../../workflow/board-view'

const props = defineProps<{ ticket: Ticket }>()
const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const current = computed(() => props.ticket.path === board.ticketPath || undefined)
const moveKeys = (['ticket-move-back', 'ticket-move-forward'] as const)
  .map((id) => ariaKeys(commandKeys(api.host.id, id)))
  .join(' ')
const shortcuts = computed(() => (canWorkOn(props.ticket, board.feature) ? moveKeys : undefined))
</script>

<template>
  <button
    type="button"
    class="card-title"
    :data-path="ticket.path"
    :aria-current="current"
    :aria-keyshortcuts="shortcuts"
    @click="navigation.openTicket(ticket.path)"
  >
    {{ ticket.title }}
  </button>
</template>

<style scoped>
/* Geschlossen oder archiviert: zurückgenommen, aber lesbar. */
.card.done .card-title,
.ticket-list tr.done .card-title {
  color: var(--muted);
}

/* Archiviert: nur der Titel tritt zurück, der Rest bleibt lesbar. Nach der Regel darüber, damit
   sie bei gleichem Gewicht gewinnt (wie vor der Zerlegung, codebase-quality/14). */
.ticket-list tr.archive .card-title {
  color: var(--hidden);
}

.card-title {
  padding: 0;
  font: inherit;
  font-weight: 620;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  overflow-wrap: anywhere;
}

.card .card-title:focus-visible {
  outline: 0;
}

.card-title:hover {
  color: var(--accent);
}
</style>
