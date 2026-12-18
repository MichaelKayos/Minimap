<script setup lang="ts">
import { computed } from 'vue'
import { reviewBugs } from '../../../../shared/workflow/review-bug'
import type { Ticket } from '../../../../shared/workflow/model'
import { columnOf, isReviewColumn, isClosed, isArchived } from '../../../../shared/workflow/board'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useGuideStore } from '../../stores/guide'
import { useMessages } from '../../composables/use-i18n'
import ReportedBugs from './ReportedBugs.vue'
const props = defineProps<{ ticket?: Ticket; pointId?: string }>()
const state = useWorkflowStateStore()
const nav = useWorkflowNavigationStore()
const guides = useGuideStore()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewBug)
const bugs = computed(() =>
  reviewBugs(state.tickets, props.ticket?.path).filter((bug) => !props.pointId || bug.origin.pointId === props.pointId)
)
const origin = computed(() => props.ticket && reviewBugs([props.ticket])[0]?.origin)
const source = computed(() => state.tickets.find((item) => item.path === origin.value?.path))
function visit() {
  const item = source.value
  if (!item || !origin.value) return
  if (
    state.config &&
    !isClosed(item) &&
    !isArchived(item) &&
    isReviewColumn(columnOf(item, state.config), state.config)
  ) {
    guides.start(item.path, origin.value.pointId)
    nav.openReview(item.path)
  } else nav.openTicket(item.path)
}
</script>
<template>
  <template v-if="ticket">
    <button v-if="origin && source" type="button" class="button quiet bug-origin" @click="visit">
      {{ words.origin }} · #{{ source.number }} · {{ origin.pointTitle }}
    </button>
    <span v-else-if="origin">{{ words.missing }}</span>
    <button
      v-for="bug in bugs"
      :key="bug.ticket.path"
      class="button quiet bug-link"
      type="button"
      @click="nav.openTicket(bug.ticket.path)"
    >
      #{{ bug.ticket.number }} · {{ bug.ticket.title }}
    </button>
  </template>
  <ReportedBugs v-else-if="bugs.length" :bugs="bugs" />
</template>
<style scoped>
button {
  overflow-wrap: anywhere;
  white-space: normal;
  text-align: left;
}
</style>
