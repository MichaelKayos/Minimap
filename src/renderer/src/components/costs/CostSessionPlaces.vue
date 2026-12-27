<script setup lang="ts">
/**
 * Die Metazeile der Kostenseite einer Session (kosten/07): Status als Punkt und Wort und wo sie zählt, je
 * Ticket, Feature und Epic ein Verweis; zählt sie nirgends, der Verweis auf „Ohne Ticket“.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { SessionPage } from '../../costs/session-page'
import CostScopeLink from './CostScopeLink.vue'
import CostSessionStatus from './CostSessionStatus.vue'

const props = defineProps<{ page: Pick<SessionPage, 'status' | 'tickets' | 'features' | 'epics'> }>()
const t = useMessages()

const unplaced = computed(() => !props.page.tickets.length && !props.page.features.length && !props.page.epics.length)
</script>

<template>
  <template v-if="page.status">
    <CostSessionStatus :status="page.status" />
    <span aria-hidden="true">·</span>
  </template>
  <template v-for="place in page.tickets" :key="place.id">
    <CostScopeLink :scope="{ kind: 'ticket', id: place.id }">{{ place.title }}</CostScopeLink>
    <span aria-hidden="true">·</span>
  </template>
  <template v-for="place in page.features" :key="place.id">
    <CostScopeLink :scope="{ kind: 'feature', id: place.id }">{{ place.title }}</CostScopeLink>
    <span aria-hidden="true">·</span>
  </template>
  <template v-for="place in page.epics" :key="place.id">
    <CostScopeLink :scope="{ kind: 'epic', id: place.id }">{{ place.title }}</CostScopeLink>
    <span aria-hidden="true">·</span>
  </template>
  <template v-if="unplaced">
    <CostScopeLink :scope="{ kind: 'without-ticket' }">{{ t.costs.groups.noTicket }}</CostScopeLink>
    <span aria-hidden="true">·</span>
  </template>
</template>
