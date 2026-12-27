<script setup lang="ts">
import { computed, watch } from 'vue'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useViewStore } from '../../stores/view'
import { useRunbook } from '../../composables/use-runbook'
import ReviewBugButton from './ReviewBugButton.vue'
import PointEvidencePanel from './PointEvidencePanel.vue'
import RunbookPanel from './RunbookPanel.vue'
import ReviewActions from './ReviewActions.vue'
import ReviewNotesPanel from './ReviewNotesPanel.vue'
import TicketReview from './TicketReview.vue'
import SeriesResult from './SeriesResult.vue'
import { useReviewSeriesStore } from '../../stores/review-series'
import { useMessages } from '../../composables/use-i18n'
import { useReviewReturnStore } from '../../stores/work-context-review-return'
import { useWorkContextsStore } from '../../stores/work-contexts'
const series = useReviewSeriesStore()
const t = useMessages()
const view = useViewStore()
const board = useWorkflowStateStore()
const path = computed(() => (view.view.kind === 'review' ? view.view.path : undefined))
const ticket = computed(() => board.tickets.find((item) => item.path === path.value))
const book = useRunbook(() => ticket.value)
// Aus dem Reiter „Reviews“ eines Arbeitsstands geöffnet: der Weg dorthin zurück (M15, Ticket 76).
const returning = useReviewReturnStore()
const contexts = useWorkContextsStore()
const backLabel = computed(() => {
  const id = returning.origin?.contextId
  const name = contexts.contexts.find((entry) => entry.id === id)?.title
  return name ? t.value.workContextReviews.back(name) : t.value.workContextReviews.backFallback
})
watch(
  [path, ticket, () => board.snapshot] as const,
  ([current, found, snapshot]) => {
    if (current !== undefined && snapshot && !found && !series.finished && current !== series.current?.path)
      void view.navigate({ type: 'features' }, { ask: false })
  },
  { immediate: true }
)
</script>
<template>
  <SeriesResult v-if="series.finished" />
  <TicketReview
    v-else-if="ticket"
    :key="ticket.path"
    :ticket="ticket"
    :editing-step="!!book.draft"
    :select-step="book.reveal"
    ><template v-if="returning.origin" #back
      ><button type="button" class="button quiet back-link" @click="returning.back()">
        {{ backLabel }}
      </button></template
    ><template #series="{ guide }">
      <button
        type="button"
        class="series-resume"
        v-if="series.current?.path === ticket.path && !series.running"
        @click="series.resume()"
      >
        {{ t.workflow.reviewSeries.resume }}
      </button>
      <template v-else-if="series.current?.path === ticket.path">
        <span class="series-position">{{
          t.workflow.reviewSeries.position(series.outcomes.length + 1, series.count)
        }}</span>
        <button
          type="button"
          class="series-defer"
          v-if="series.count > series.outcomes.length + 1"
          :disabled="guide.paused || guide.busy"
          @click="series.defer()"
        >
          {{ t.workflow.reviewSeries.defer }}
        </button>
      </template></template
    ><template #point="{ point, guide }"
      ><ReviewBugButton :ticket="ticket" :point="point" :guide="guide" /><PointEvidencePanel
        :ticket="ticket"
        :point="point" /></template
    ><template #actions="context"><ReviewActions v-bind="context" /></template
    ><template #notes="{ notes }"><ReviewNotesPanel :model="notes" :path="ticket.path" /></template
    ><template #runbook="{ notes }"><RunbookPanel :model="book" :notes="notes" /></template
  ></TicketReview>
</template>
