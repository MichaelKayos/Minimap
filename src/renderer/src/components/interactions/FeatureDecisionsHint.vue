<script setup lang="ts">
/**
 * Die Entscheidungen an einem Feature (agent-driven-interactions/19, Q44) im Kopf seines Boards (`featureHints`):
 * die am Feature selbst und die an seinen Tickets, automatisch über die Session und von Hand verknüpft.
 */
import { computed } from 'vue'
import { useLinkBoard } from '../../composables/use-link-board'
import { linkedAtFeature } from '../../interactions/board-links'
import { useInteractionLinksStore } from '../../stores/interaction-links'
import { useInteractionsStore } from '../../stores/interactions'
import LinkedDecisions from './LinkedDecisions.vue'

const props = defineProps<{ feature: { id: string } }>()
const store = useInteractionsStore()
const links = useInteractionLinksStore()
const board = useLinkBoard()
const linked = computed(() => linkedAtFeature(store.items, links.manual, board.value, props.feature.id))
</script>

<template>
  <LinkedDecisions :linked="linked" />
</template>
