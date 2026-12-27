<script setup lang="ts">
/** Eine Meldung: Kennung, Titel, Typ und Stand als Wort, mit dem Knopf zum Entfernen; ohne Ticket nur die Kennung. */
import type { FollowUpsView } from '../../../workflow/release-follow-ups'
import BoardTicketType from '../BoardTicketType.vue'
import ScopeRow from './ScopeRow.vue'
import ScopeTicketState from './ScopeTicketState.vue'

defineProps<{ row: FollowUpsView['rows'][number] }>()
const emit = defineEmits<{ remove: [] }>()
</script>

<template>
  <ScopeRow
    v-if="row.found"
    :reference="row.reference"
    :title="row.found.title"
    :removable="`${row.reference} ${row.found.title}`"
    @remove="emit('remove')"
  >
    <BoardTicketType class="type" :type="row.found.type" />
    <ScopeTicketState :state="row.found.state" />
  </ScopeRow>
  <ScopeRow v-else missing :title="row.reference" :removable="row.reference" @remove="emit('remove')" />
</template>

<style scoped>
.type {
  font-size: var(--text-s);
}
</style>
