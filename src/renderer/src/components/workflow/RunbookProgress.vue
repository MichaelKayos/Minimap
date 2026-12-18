<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Runbook } from '../../composables/use-runbook'

const props = defineProps<{ model: Runbook }>()
const t = useMessages()
const words = computed(() => t.value.workflow.runbook)

const query = computed({ get: () => props.model.query, set: props.model.search })
</script>
<template>
  <div>
    <div class="run-progress" aria-live="polite">
      <strong>{{ words.delivery }}</strong><span>{{ words.progress(model.done, model.steps.length) }}</span>
    </div>
    <progress :value="model.done" :max="model.steps.length" :aria-label="words.delivery" />
    <div class="run-filters">
      <input
        type="search"
        v-model="query"
        :placeholder="words.search"
        :aria-label="words.search"
        @keydown.esc.stop.prevent="query = ''"
      />
      <button class="button quiet" type="button" :aria-pressed="!model.pending" @click="model.showPending(false)">
        {{ words.all }}
      </button>
      <button class="button quiet pending" type="button" :aria-pressed="model.pending" @click="model.showPending(true)">
        {{ words.pending }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.run-progress {
  justify-content: space-between;
  font-variant-numeric: tabular-nums;
}
progress {
  width: 100%;
  height: 6px;
  accent-color: var(--green);
}
.run-filters {
  margin-block: 12px;
}
.run-filters input {
  flex: 1;
  min-width: min(100%, 160px);
}

.run-filters [aria-pressed='true'] {
  background: var(--accent-bg);
  color: var(--text);
}
</style>
