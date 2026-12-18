<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { useReviewSeriesStore } from '../../stores/review-series'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useMessages } from '../../composables/use-i18n'
import QuickUndo from './QuickUndo.vue'
const series = useReviewSeriesStore()
const navigation = useWorkflowNavigationStore()
const board = useWorkflowStateStore()
const t = useMessages()
const labels = computed(() => t.value.workflow.reviewSeries)
const titles = computed(() => new Map(board.features.map((f) => [f.id, f.title])))
// Abgenommene und zurückgegebene Tickets stehen getrennt, jeweils in Entscheidungsreihenfolge.
const groups = computed(() =>
  (['accept', 'return'] as const).map((kind) => ({ kind, rows: series.outcomes.filter((row) => row.kind === kind) }))
)
const heading = useTemplateRef('heading')
onMounted(() => heading.value?.focus())
</script>
<template>
  <section class="page series-result">
    <header><h1 ref="heading" class="page-title" tabindex="-1">{{ labels.finished }}</h1></header>
    <QuickUndo />
    <div class="body">
      <section v-for="group in groups" :key="group.kind" :class="'series-group ' + group.kind">
        <h2>{{ labels[group.kind] }} · {{ group.rows.length }}</h2>
        <ul v-if="group.rows.length">
          <li v-for="{ ticket } in group.rows" :key="ticket.path">
            <button class="series-outcome" type="button" @click="series.inspect(ticket.path)">
              <span class="truncate"
                >{{ titles.get(ticket.feature) || ticket.feature }} · #{{ ticket.number }} {{ ticket.title }}</span
              ><strong>{{ labels[group.kind] }}</strong>
            </button>
          </li>
        </ul>
      </section>
      <div class="series-actions">
        <button type="button" class="button quiet" @click="navigation.showFeatures()">
          {{ t.workflow.features.title }}
        </button>
        <button type="button" class="button quiet series-close" @click="series.close()">{{ labels.close }}</button>
      </div>
    </div>
  </section>
</template>
<style scoped>
h2 {
  margin: 16px 0 0;
  font-size: var(--text-m);
  font-weight: 600;
}
.series-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
ul {
  list-style: none;
  padding: 0;
  margin: 12px 0;
}
li + li {
  border-top: 1px solid var(--line);
}
.series-outcome {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border: 0;
  background: transparent;
  padding: 10px 0;
  font: inherit;
  color: var(--text);
  cursor: pointer;
}
.series-outcome:hover {
  background: var(--hover);
}
</style>
