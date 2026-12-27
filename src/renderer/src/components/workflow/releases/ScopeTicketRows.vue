<script setup lang="ts">
/**
 * Die Tickets eines Eintrags auf der Seite eines Releases mit ihrem Stand; die eines veröffentlichten Releases stehen
 * ohne Stand da (D30).
 */
import { kindIcons, type ScopeCard } from '../../../workflow/releases-view'
import ScopeRow from './ScopeRow.vue'
import ScopeTicketState from './ScopeTicketState.vue'

defineProps<{
  tickets: ScopeCard['tickets']
  /** Unter einem Epic oder Feature; sonst ist das Ticket selbst der Eintrag und trägt das Symbol. */
  nested: boolean
}>()
</script>

<template>
  <ul class="tickets" :class="{ nested }">
    <li v-for="ticket in tickets" :key="ticket.path">
      <ScopeRow :icon="nested ? undefined : kindIcons.ticket" :reference="ticket.reference" :title="ticket.title">
        <ScopeTicketState v-if="ticket.state" :state="ticket.state" />
      </ScopeRow>
    </li>
  </ul>
</template>

<style scoped>
.tickets {
  margin: 0;
  padding: 0;
  list-style: none;
}

.tickets.nested {
  padding: 0 0 6px 27px;
}

/* Die Tickets eines Epics oder Features stehen dichter als die Einträge. */
.nested :deep(.row) {
  min-height: 32px;
  padding-block: 4px;
}
</style>
