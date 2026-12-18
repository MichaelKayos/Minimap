<script setup lang="ts">
import { useRepeatChecks } from '../../composables/use-repeat-checks'
import { computed, reactive } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { latestReviewVerdict } from '../../../../shared/workflow/review-verdict'
import { reviewDecision } from '../../../../shared/workflow/review-decision'
import { useTicketSummary } from '../../composables/use-ticket-changes'
import { useMessages } from '../../composables/use-i18n'
import { useNow } from '../../composables/use-now'
import { formatTime, formatWait } from '../../util/format'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{ ticket: Ticket; feature: string; since: number | undefined }>()
const emit = defineEmits<{ open: [] }>()
const now = useNow()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewList)
const summary = useTicketSummary(() => props.ticket)
const { details, label } = summary
const repeats = useRepeatChecks(props, reactive(summary))
const verdict = computed(() => latestReviewVerdict(props.ticket))
const checked = computed(() => props.ticket.criteria.filter((item) => item.checked).length)
const status = computed(() => {
  const text = t.value.workflow.board.reviewDecision
  const counts = reviewDecision(props.ticket.criteria, details.value ?? null, repeats.options).evidenceCounts
  if (!props.ticket.criteria.length) return text.empty
  const states = (['stale', 'unknown', 'missing', 'current'] as const).filter((key) => counts[key])
  return states.map((key) => (states.length === 1 ? text[key] : counts[key] + ' ' + text[key])).join(' · ')
})
</script>
<template>
  <button class="review-row" type="button" @click="emit('open')">
    <span class="what">
      <strong class="title truncate" :title="ticket.title"
        ><span class="number">#{{ ticket.number }}</span> {{ ticket.title }}</strong
      >
      <span class="where"
        ><span class="truncate">{{ feature }}</span><span>· {{ label }}</span>
        <span v-if="verdict" :title="verdict.date + ' · ' + verdict.reason"
          >· {{ t.workflow.review.review }} {{ t.workflow.review[verdict.verdict] }}</span
        ></span
      >
    </span>
    <span class="proof"
      ><span v-if="ticket.criteria.length">{{ words.criteria(checked, ticket.criteria.length) }} · </span
      >{{ status }}</span
    >
    <time
      v-if="since !== undefined"
      :title="words.since(formatTime(since))"
      :datetime="new Date(since).toISOString()"
      >{{ formatWait(since, now) }}</time
    >
    <span v-else>{{ words.unknown }}</span>
    <AppIcon name="right" class="go" />
  </button>
</template>
<style scoped>
.review-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(150px, auto) 96px 16px;
  align-items: center;
  gap: 4px 16px;
  width: 100%;
  padding: 9px 14px;
  font: inherit;
  color: var(--muted);
  text-align: left;
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: var(--text-s);
}
.review-row:hover {
  background: var(--hover);
}
.review-row:focus-visible {
  outline-offset: -2px;
}
.review-row:hover .go {
  color: var(--accent);
}
.what {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--text);
}
.number {
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  font-weight: 400;
}
.where {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
  min-width: 0;
}
.proof,
time {
  text-align: end;
  font-variant-numeric: tabular-nums;
}
@container workflow (max-width:760px) {
  .review-row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 8px;
  }
  .proof {
    grid-column: 1;
    grid-row: 2;
    text-align: start;
  }
  .go {
    justify-self: end;
  }
}
</style>
