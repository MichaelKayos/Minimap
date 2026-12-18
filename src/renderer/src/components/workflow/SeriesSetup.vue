<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { seriesSelection, type SeriesFacts, type SeriesScope } from '../../../../shared/workflow/review-series'
import { useReviewSeriesStore } from '../../stores/review-series'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import WorkflowDialog from './WorkflowDialog.vue'
import SeriesReadiness from './SeriesReadiness.vue'
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const labels = computed(() => t.value.workflow.reviewSeries)
const board = useWorkflowStateStore()
const series = useReviewSeriesStore()
const filter = reactive({ scope: 'all' as SeriesScope, query: '', feature: '', epic: '' })
const scopes = ['all', 'attention', 'ready', 'again'] as const
const facts = reactive(new Map<string, SeriesFacts>())
const features = computed(() => {
  const ids = new Set(board.reviewTickets.map((ticket) => ticket.feature))
  return board.features.filter((f) => ids.has(f.id)).sort((a, b) => a.title.localeCompare(b.title))
})
const epics = computed(() => {
  const ids = new Set(features.value.flatMap((f) => (f.epic ? [f.epic] : [])))
  return [...ids]
    .map((id) => ({ id, title: board.config?.epics.find((e) => e.id === id)?.title || id }))
    .sort((a, b) => a.title.localeCompare(b.title))
})
const options = computed(() => features.value.filter((f) => !filter.epic || f.epic === filter.epic))
watch(options, (list) => {
  if (!list.some((f) => f.id === filter.feature)) filter.feature = ''
})
const checking = computed(() => filter.scope === 'attention' || filter.scope === 'ready')
const candidates = computed(() =>
  seriesSelection(board.reviewTickets, features.value, facts, { ...filter, scope: 'all' })
)
const selected = computed(() => seriesSelection(candidates.value, features.value, facts, filter))
const loading = computed(() => {
  if (filter.scope === 'all') return false
  const key = checking.value ? 'ready' : 'again'
  return candidates.value.some((ticket) => facts.get(ticket.path)?.[key] === undefined)
})
function setReady(path: string, ready: boolean | undefined) {
  facts.set(path, { ready })
}
watch(
  [() => filter.scope === 'again', () => board.reviewTickets] as const,
  ([again, tickets], _, cleanup) => {
    if (!again) return
    facts.clear()
    let live = true
    cleanup(() => {
      live = false
    })
    for (const { path } of tickets) {
      void api.workflow
        .returnHistory(path)
        .then((reply) => {
          if (live) facts.set(path, { again: !!reply && 'entries' in reply && !!reply.entries.length })
        })
        .catch(() => {
          if (live) facts.set(path, { again: false })
        })
    }
  },
  { flush: 'sync' }
)
function submit() {
  if (!selected.value.length || loading.value) return
  series.start(selected.value)
  emit('close')
}
</script>
<template>
  <WorkflowDialog :title="labels.title" @close="emit('close')" @submit="submit">
    <label class="field"
      ><span>{{ labels.query }}</span
      ><input autofocus type="search" name="query" v-model="filter.query" :placeholder="labels.placeholder"
    /></label>
    <label class="field"
      ><span>{{ labels.scope }}</span
      ><select name="scope" v-model="filter.scope">
        <option v-for="mode in scopes" :key="mode" :value="mode">{{ labels[mode] }}</option>
      </select></label
    >
    <div class="series-filters">
      <label class="field"
        ><span>{{ labels.epic }}</span
        ><select name="epic" v-model="filter.epic">
          <option value="">{{ labels.epics }}</option>
          <option v-for="epic in epics" :key="epic.id" :value="epic.id">{{ epic.title }}</option>
        </select></label
      >
      <label class="field"
        ><span>{{ labels.feature }}</span
        ><select name="feature" v-model="filter.feature">
          <option value="">{{ labels.features }}</option>
          <option v-for="item in options" :key="item.id" :value="item.id">{{ item.title || item.id }}</option>
        </select></label
      >
    </div>
    <template v-if="checking"
      ><SeriesReadiness
        v-for="ticket in candidates"
        :key="ticket.path"
        :ticket="ticket"
        @result="setReady(ticket.path, $event)"
    /></template>
    <div class="series-preview" aria-live="polite">
      <span v-if="loading">{{ labels.loading }}</span>
      <span v-else-if="!selected.length">{{ labels.empty }}</span>
      <template v-else
        ><strong>{{ labels.count(selected.length) }}</strong> · {{ labels.order }}
        <ol>
          <li v-for="ticket in selected.slice(0, 4)" :key="ticket.path" class="truncate">
            #{{ ticket.number }} {{ ticket.title }}
          </li>
        </ol>
        <span v-if="selected.length > 4">{{ t.workflow.reviewList.more(selected.length - 4) }}</span>
      </template>
    </div>
    <template #actions>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.cancel }}</button>
      <button type="submit" class="button primary" :disabled="loading || !selected.length">{{ labels.submit }}</button>
    </template></WorkflowDialog
  >
</template>
<style scoped>
.series-filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.series-preview {
  font-size: var(--text-m);
  color: var(--muted);
}
strong,
li {
  color: var(--text);
}
ol {
  margin: 8px 0 0;
  padding-left: 16px;
}
</style>
