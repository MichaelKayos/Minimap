<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import type { ReviewContext } from '../../composables/use-review-actions'
defineProps<{ counts: ReviewContext['decision']['counts']; total: number; head: string | null }>()
const t = useMessages()
</script>
<template>
  <div class="review-meta">
    <span>{{ t.workflow.review.count(counts.verified, counts.reported, counts.attention) }}</span>
    <progress
      v-if="total"
      :aria-label="t.workflow.board.reviewDecision.verified"
      :value="counts.verified"
      :max="total"
    />
    <span v-if="head">{{ head.slice(0, 8) }}</span>
  </div>
</template>
<style scoped>
.review-meta {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px 12px;
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
progress {
  height: 6px;
  width: 98px;
  align-self: center;
  accent-color: var(--green);
}
</style>
