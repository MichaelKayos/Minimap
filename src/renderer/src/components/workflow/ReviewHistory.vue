<script setup lang="ts">
import { computed, onMounted, useId } from 'vue'
import { observationKinds } from '../../../../shared/workflow/review-history'
import { useMessages } from '../../composables/use-i18n'
import { useReviewHistoryStore } from '../../stores/review-history'
import { formatTime } from '../../util/format'
const privacy = useId()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewHistory)
const history = useReviewHistoryStore()
const recent = computed(() => history.state?.events.slice().reverse() ?? [])
const counts = computed(() =>
  observationKinds.map((kind) => ({ kind, total: recent.value.filter((entry) => entry.kind === kind).length }))
)
const problem = computed(() => (history.problem === 'not-deleted' ? words.value.notDeleted : words.value.failed))
function toggled(event: Event) {
  if ((event.target as HTMLDetailsElement).open) void history.refresh()
}
onMounted(history.refresh)
</script>
<template>
  <details class="review-history" @toggle="toggled">
    <summary>{{ words.title }}</summary>
    <p v-if="history.state === null" role="alert">
      {{ problem }}
      <button class="button quiet" type="button" @click="history.refresh()">{{ words.retry }}</button
      ><button type="button" class="button quiet" @click="history.set(false)">{{ words.stop }}</button>
    </p>
    <template v-else-if="history.state">
      <label
        ><input
          type="checkbox"
          :aria-describedby="privacy"
          :checked="history.state.enabled"
          :disabled="history.saving"
          @change="history.set(($event.target as HTMLInputElement).checked)"
        />{{ words.enable }}</label
      >
      <p :id="privacy">{{ words.privacy }}</p>
      <template v-if="history.state.enabled">
        <dl>
          <template v-for="row in counts" :key="row.kind">
            <dt>{{ words.kind[row.kind] }}</dt>
            <dd>{{ row.total }}</dd>
          </template>
        </dl>
        <details v-if="recent.length">
          <summary>{{ words.log }} · {{ recent.length }}</summary>
          <ol>
            <li v-for="(entry, i) in recent" :key="i">
              <time :datetime="new Date(entry.at).toISOString()" :title="formatTime(entry.at)">{{
                formatTime(entry.at)
              }}</time>
              <span>{{ words.kind[entry.kind] }}</span><code>{{ entry.ticket.slice(0, 10) }}</code>
            </li>
          </ol>
        </details>
      </template>
    </template>
  </details>
</template>
<style scoped>
.review-history {
  margin-top: 16px;
  font-size: var(--text-m);
}
label,
li {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 10px;
}
p,
time,
code {
  color: var(--muted);
}
p {
  margin: 4px 0;
}
dl {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  max-width: 38rem;
  gap: 5px 16px;
}
dd {
  font-variant-numeric: tabular-nums;
  margin: 0;
}
ol {
  list-style: none;
  padding: 0;
  max-height: 18rem;
  overflow: auto;
}
</style>
