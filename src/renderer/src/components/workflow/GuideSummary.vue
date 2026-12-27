<script setup lang="ts">
import AppIcon from '../ui/AppIcon.vue'
import { computed } from 'vue'
import type { GuidedReview } from '../../composables/use-guided-review'
import type { ReviewContext } from '../../composables/use-review-actions'
import { manualCount } from '../../workflow/guide-points'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ guide: GuidedReview; decision: ReviewContext['decision'] }>()
defineEmits<{ inspect: [index: number] }>()
const unresolved = computed(() =>
  props.decision.rows.map((row, index) => ({ ...row, index })).filter((row) => row.verdict !== 'verified')
)
const noComparison = computed(() => props.guide.points.some((point) => point.id === 'stand'))
const points = computed(() => props.guide.points.filter((point) => point.id !== 'stand'))
const t = useMessages()
const words = computed(() => t.value.workflow.guide)
const manual = computed(() => manualCount(props.decision))
</script>
<template>
  <div class="guide-summary">
    <slot />
    <p v-if="manual">{{ words.manual(manual, decision.rows.length) }}</p>
    <section v-if="noComparison" class="unresolved">
      <h3>{{ t.workflow.reviewList.progress(decision.counts.verified, decision.rows.length) }}</h3>
      <p>{{ t.workflow.review.noRevision }}</p>
      <ul>
        <li v-for="row in unresolved" :key="row.index">
          <button type="button" class="inspect-criterion" @click="$emit('inspect', row.index)">
            <span>{{ row.criterion.label }}</span>
            <strong>{{ t.workflow.board.reviewDecision[row.verdict] }} <AppIcon name="right" class="small" /></strong>
          </button>
        </li>
      </ul>
    </section>
    <ul v-if="points.length">
      <li v-for="item in points" :key="item.id">
        <button type="button" @click="guide.go(item.id)">
          <span>{{ item.title }} <small>{{ item.expected }}</small></span
          ><strong>{{ words[guide.mark(item)] }}</strong>
        </button>
      </li>
    </ul>
  </div>
</template>
<style scoped>
.unresolved h3 {
  font-size: var(--text-base);
  margin: 0;
}
.unresolved p {
  color: var(--muted);
  font-size: var(--text-m);
  margin: 4px 0 8px;
}
.inspect-criterion strong {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--accent);
}
.inspect-criterion span {
  overflow-wrap: anywhere;
}
@container review (max-width:560px) {
  li .inspect-criterion {
    flex-wrap: wrap;
    gap: 4px;
  }
}
ul {
  list-style: none;
  padding: 0;
  margin: 0 0 16px;
}
li button {
  display: flex;
  align-items: baseline;
  gap: 10px;
  justify-content: space-between;
  width: 100%;
  padding: 12px 8px;
  background: transparent;
  color: var(--text);
  font: inherit;
  text-align: left;
  border: 0;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
}
li button:hover {
  background: var(--hover);
}
small,
li strong {
  font-size: var(--text-m);
  color: var(--muted);
}
li strong {
  flex: none;
}
@container review (max-width:560px) {
  small {
    display: block;
  }
}
</style>
