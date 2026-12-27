<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { RepeatChecks } from '../../composables/use-repeat-checks'
import type { ReviewOverview } from '../../../../shared/workflow/review-overview'
const props = defineProps<{ rows: ReviewOverview['open']; repeats: RepeatChecks; head: string | null }>()
defineEmits<{ changes: []; close: [] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.review)
const affected = computed(() => props.rows.filter((row) => row.evidence.some((item) => item.status === 'stale')))
const eligible = computed(() =>
  affected.value.filter(
    (row) =>
      row.criterion.plan?.reference.kind === 'workflow' &&
      row.verdict !== 'verified' &&
      !props.repeats.running(row.index)
  )
)
const running = computed(() => affected.value.filter((row) => props.repeats.running(row.index)).length)
const finished = computed(
  () =>
    affected.value.filter((row) => {
      const result = props.repeats.results.get(row.index)
      return result && result.input.head === props.head && !props.repeats.running(row.index)
    }).length
)
/** Zustand der Wiederholung als Wort; ein Ergebnis zählt nur für den angezeigten Stand. */
function state(index: number) {
  if (props.repeats.running(index)) return words.value.outcome.running
  const error = props.repeats.errors.get(index)
  if (error) return words.value.repeat[error]
  const result = props.repeats.results.get(index)
  return result?.input.head === props.head ? words.value.outcome[result.outcome] : undefined
}
</script>
<template>
  <section class="repeat-comparison" tabindex="-1">
    <h2>{{ words.showState }} · {{ head?.slice(0, 8) }}</h2>
    <p role="status">{{ words.repeat.progress(running, finished) }}</p>
    <ul>
      <li v-for="row in affected" :key="row.index">
        {{ row.criterion.label }}
        <template v-for="(item, i) in row.evidence" :key="i">
          <code v-if="item.status === 'stale'">
            · {{ item.commit?.slice(0, 8) ?? t.workflow.board.reviewDecision.unknown }}</code
          >
        </template>
        <strong v-if="state(row.index)"> · {{ state(row.index) }}</strong>
      </li>
    </ul>
    <div>
      <button type="button" class="button quiet" @click="$emit('changes')">{{ words.inspectChanges }}</button>
      <button
        type="button"
        class="button repeat-all"
        v-if="eligible.length && repeats.head"
        @click="eligible.forEach((row) => repeats.repeat(row.index))"
      >
        {{ words.repeat.all(eligible.length) }}
      </button>
      <button type="button" class="button quiet" @click="$emit('close')">{{ words.repeat.close }}</button>
    </div>
  </section>
</template>
<style scoped>
.repeat-comparison {
  padding-block: 14px;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--line);
}
ul {
  padding-left: 18px;
  line-height: 1.55;
}
div {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
