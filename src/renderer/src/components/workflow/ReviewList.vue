<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import { reviewColumn } from '../../../../shared/workflow/board'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useBacklogSectionsStore } from '../../stores/backlog-sections'
import { useMessages } from '../../composables/use-i18n'
import BacklogSection from './BacklogSection.vue'
import ReviewRow from './ReviewRow.vue'

import SeriesEntry from './SeriesEntry.vue'
const props = defineProps<{ environmentPath?: string | undefined }>()
const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const sections = useBacklogSectionsStore()
const words = useMessages()
const list = useTemplateRef('list')
const nextLabel = computed(() =>
  sections.reviewExpanded
    ? words.value.workflow.reviewList.less
    : words.value.workflow.reviewList.more(board.reviewTickets.length - limit)
)
const available = computed(() => board.config && reviewColumn(board.config))
const open = computed(() => !sections.collapsedOf(props.environmentPath).includes('review'))
const titles = computed(() => new Map(board.features.map((item) => [item.id, item.title])))
const limit = 8
const shown = computed(() => (sections.reviewExpanded ? board.reviewTickets : board.reviewTickets.slice(0, limit)))
function visit(path: string) {
  const top = list.value?.closest('.body')?.scrollTop ?? 0
  sections.reviewPosition = { path, top }
  navigation.openReview(path)
}
onMounted(async () => {
  const saved = sections.reviewPosition
  if (!saved) return
  sections.reviewPosition = undefined
  await nextTick()
  const container = list.value?.closest('.body')
  if (!container) return
  container.scrollTop = saved.top
  const buttons = list.value?.querySelectorAll<HTMLButtonElement>('.review-row')
  buttons?.[shown.value.findIndex((ticket) => ticket.path === saved.path)]?.focus({ preventScroll: true })
})
</script>
<template>
  <BacklogSection
    v-if="available"
    class="review-section"
    :class="{ collapsed: !open }"
    id="review"
    :title="words.workflow.reviewList.title"
    :count="board.reviewTickets.length"
    :open="open"
    :attention="{ needsYou: 0, running: 0 }"
    @toggle="sections.toggle(environmentPath, 'review')"
  >
    <template #entry> <SeriesEntry /> </template>
    <template v-if="open">
      <p v-if="!shown.length">{{ words.workflow.reviewList.empty }}</p>
      <ul v-else ref="list" class="review-list">
        <li v-for="ticket in shown" :key="ticket.path">
          <ReviewRow
            :ticket="ticket"
            :feature="titles.get(ticket.feature) || ticket.feature"
            :since="board.snapshot?.reviewSince?.[ticket.path]"
            @open="visit(ticket.path)"
          />
        </li>
      </ul>
      <button
        v-if="board.reviewTickets.length > limit"
        class="button quiet more"
        type="button"
        @click="sections.reviewExpanded = !sections.reviewExpanded"
      >
        {{ nextLabel }}
      </button>
    </template>
  </BacklogSection>
</template>
<style scoped>
.review-section {
  margin-bottom: 20px;
}
.review-section.collapsed {
  margin-bottom: 8px;
}
.review-list {
  list-style: none;
  padding: 0;
  margin: 0;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: hidden;
}
li + li {
  border-top: 1px solid var(--line);
}
p {
  font-size: var(--text-m);
  color: var(--muted);
  margin: 0;
}
.more {
  margin-top: 8px;
}
</style>
