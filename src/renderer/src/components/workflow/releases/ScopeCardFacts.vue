<script setup lang="ts">
/** Die Wörter unter dem Titel einer Karte: „nicht gefunden“, der Zustand eines Tickets, „in 2 Releases“, „ungespeichert“. */
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useReleasePlanningStore } from '../../../stores/release-planning'
import type { ScopeCard } from '../../../workflow/releases-view'
import ScopeTicketState from './ScopeTicketState.vue'

const props = defineProps<{ card: ScopeCard; unsaved: boolean }>()

const planning = useReleasePlanningStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)
const state = computed(() => (props.card.kind === 'ticket' ? props.card.tickets[0]?.state : undefined))
/** Die ruhigen Plaketten; mehrere Releases nennt nur ein Ticket (D10). */
const badges = computed(() => {
  const count = state.value ? planning.versionsOf(props.card).length : 0
  return [
    ...(props.card.found ? [] : [words.value.common.notFound]),
    ...(count > 1 ? [words.value.planning.inReleases(count)] : [])
  ]
})
</script>

<template>
  <p v-if="state || badges.length || unsaved" class="facts">
    <ScopeTicketState v-if="state" :state="state" />
    <span v-for="badge in badges" :key="badge" class="quiet-badge">{{ badge }}</span>
    <span v-if="unsaved" class="quiet-badge unsaved">{{ words.planning.unsaved }}</span>
  </p>
</template>

<style scoped>
.facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin: 0;
}

.facts .unsaved {
  color: var(--accent);
  border-color: var(--line-accent);
}
</style>
