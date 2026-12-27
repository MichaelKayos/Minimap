<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { ReviewOverview } from '../../../../shared/workflow/review-overview'
import { useMessages } from '../../composables/use-i18n'
import type { RepeatChecks } from '../../composables/use-repeat-checks'
import ReviewCheckActions from './ReviewCheckActions.vue'
import { useRovingButtons } from '../../composables/use-roving-buttons'
defineProps<{ rows: ReviewOverview['open']; repeats?: RepeatChecks }>()
const t = useMessages()
const words = computed(() => t.value.workflow.review)
const status = computed(() => t.value.workflow.board.reviewDecision)
const list = useTemplateRef<HTMLElement>('list')
const roving = useRovingButtons(list, '.check-actions button')
type Evidence = ReviewOverview['open'][number]['evidence'][number]
function description(item: Evidence) {
  const result = 'kind' in item ? words.value.kind[item.kind] : words.value.outcome[item.outcome]
  return [status.value[item.status], words.value.source[item.source], result].join(' · ')
}
function basis(item: Evidence) {
  if (item.reuse === 'unchanged') return words.value.reused
  if (item.reuse === 'missing' || item.reuse === 'incomplete') return words.value.basisMissing
  return undefined
}
</script>
<template>
  <ul ref="list" class="criteria" @focusin="roving.focusin" @keydown="roving.keydown">
    <li v-for="row in rows" :key="row.index" :data-criterion="row.index" tabindex="-1">
      <strong class="status" :class="row.verdict">{{ status[row.verdict] }}</strong>
      <div>
        <div class="label">
          {{ row.criterion.label }}<strong v-if="!row.criterion.checked"> · {{ words.openItem }}</strong>
        </div>
        <p v-if="!row.evidence.length">{{ status.missing }}</p>
        <p v-for="(item, i) in row.evidence" :key="i">
          <span>{{ description(item) }}</span>
          <code v-if="item.commit"> · {{ item.commit.slice(0, 8) }}</code>
          <span v-if="basis(item)"> · {{ basis(item) }}</span>
          <span class="evidence">{{ item.text }}</span>
        </p>
        <ReviewCheckActions :repeats="repeats" :row="row" />
      </div>
    </li>
  </ul>
</template>
<style scoped>
.criteria {
  list-style: none;
  padding: 0;
  margin: 0;
}
li {
  display: grid;
  grid-template-columns: 9rem minmax(0, 1fr);
  align-items: baseline;
  gap: 4px 14px;
  padding-block: 14px;
  border-bottom: 1px solid var(--line);
}
li:focus {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
.label {
  font-weight: 550;
  white-space: pre-wrap;
}
p {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}
.evidence {
  display: block;
  white-space: pre-wrap;
  color: var(--text);
  margin-top: 3px;
}
.status {
  font-size: var(--text-s);
}
.attention {
  color: var(--amber);
}
.verified {
  color: var(--green);
}
.reported {
  color: var(--blue);
}
@container review (max-width:560px) {
  li {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
