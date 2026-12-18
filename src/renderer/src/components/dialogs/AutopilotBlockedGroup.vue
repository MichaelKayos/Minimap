<script setup lang="ts">
/**
 * „Blockiert“ im Reiter „Tickets“ (always-on-agents/08, Q33): zugeklappt, je
 * Ticket, wodurch es blockiert ist.
 */
import type { BlockedRow } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import AutopilotTicketRow from './AutopilotTicketRow.vue'

defineProps<{ rows: readonly BlockedRow[] }>()

const t = useMessages()
</script>

<template>
  <details class="group blocked">
    <summary>
      <h2>{{ t.autopilot.tickets.blocked }} <span class="count">({{ rows.length }})</span></h2>
      <AppIcon name="right" />
    </summary>
    <ul class="ticket-list">
      <AutopilotTicketRow v-for="row in rows" :key="row.label.path" :label="row.label">
        <template v-if="row.blockers">{{ t.autopilot.tickets.blockedBy(row.blockers) }}</template>
      </AutopilotTicketRow>
    </ul>
  </details>
</template>

<style scoped>
/* „Blockiert“ zugeklappt, Pfeil nach rechts, aufgeklappt nach unten. */
details.group {
  display: block;
}

details > summary {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  list-style: none;
  border-radius: var(--radius-s);
}

details > summary::-webkit-details-marker {
  display: none;
}

details > summary:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

details > summary .ui-icon {
  width: 13px;
  height: 13px;
  color: var(--muted);
  transition: transform 0.12s ease-out;
}

details[open] > summary .ui-icon {
  transform: rotate(90deg);
}

details[open] > summary {
  margin-bottom: 10px;
}

@media (prefers-reduced-motion: reduce) {
  details > summary .ui-icon {
    transition: none;
  }
}
</style>
