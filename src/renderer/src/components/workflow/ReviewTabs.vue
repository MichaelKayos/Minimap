<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { GuidedReview } from '../../composables/use-guided-review'
import { useMessages } from '../../composables/use-i18n'
import { useReviewActionsStore } from '../../stores/review-actions'

const props = defineProps<{
  guide: GuidedReview
  ticketPath: string
  label: string
  notes: boolean
  runbook: boolean
}>()
const emit = defineEmits<{ details: []; changes: [] }>()
const tab = defineModel<'overview' | 'changes' | 'notes' | 'runbook'>({ required: true })
const t = useMessages()
const words = computed(() => t.value.workflow.review)
const guideLabel = computed(() => {
  const labels = t.value.workflow.guide
  if (props.guide.active && !props.guide.paused) return labels.pause
  return props.guide.started ? labels.resume : labels.start
})

const actions = useReviewActionsStore()
function current(value: typeof tab.value) {
  return tab.value === value ? 'page' : undefined
}
const changesTab = useTemplateRef('changesTab')
defineExpose({ focus: () => changesTab.value?.focus() })
</script>
<template>
  <nav class="review-tabs" :aria-label="words.title">
    <template v-if="!guide.active">
      <button type="button" :aria-current="current('overview')" @click="tab = 'overview'">
        {{ words.overview }}
      </button>
      <button
        class="changes-tab"
        ref="changesTab"
        type="button"
        :aria-current="current('changes')"
        @click="emit('changes')"
      >
        {{ words.changes }} <span>{{ label }}</span>
      </button>
      <button type="button" v-if="notes" :aria-current="current('notes')" @click="tab = 'notes'">
        {{ words.notes }}
      </button>
      <button type="button" v-if="runbook" :aria-current="current('runbook')" @click="tab = 'runbook'">
        {{ words.runbook }}
      </button>
      <slot name="guide" />
    </template>
    <template v-else>
      <a href="#overview" class="guide-details" @click.prevent="emit('details')">{{ t.workflow.guide.details }}</a>
      <span v-if="guide.paused" role="status">{{ t.workflow.guide.paused }}</span>
      <slot name="series" />
    </template>
    <a v-if="!actions.receipts.has(ticketPath)" href="#guide" class="guide-link" @click.prevent="guide.toggle()">{{
      guideLabel
    }}</a>
  </nav>
</template>
<style scoped>
.review-tabs,
.review-tabs button,
.review-tabs :slotted(button) {
  display: flex;
  align-items: baseline;
}
.review-tabs {
  flex: none;
  gap: 24px;
  padding: 0 var(--page-inline);
  border-bottom: 1px solid var(--line);
  overflow-x: auto;
}
.review-tabs button,
.review-tabs :slotted(button) {
  font: inherit;
  font-weight: 550;
  gap: 8px;
  white-space: nowrap;
  padding: 10px 0;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.review-tabs :slotted(button:hover),
.review-tabs button:hover,
.review-tabs button[aria-current] {
  color: var(--text);
}
.review-tabs button[aria-current] {
  border-color: var(--accent);
}
.changes-tab span {
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

@container review (max-width:670px) {
  .review-tabs {
    gap: 16px;
  }
}
.guide-link,
.guide-details {
  color: var(--accent);
  white-space: nowrap;
  cursor: pointer;
  text-decoration: none;
}
.guide-link {
  margin-left: auto;
}
.review-tabs a:hover {
  text-decoration: underline;
}
.review-tabs .guide-details {
  padding: 10px 0;
}
</style>
