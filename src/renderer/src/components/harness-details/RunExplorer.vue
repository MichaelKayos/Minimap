<script setup lang="ts">
import { isClaudeInstance } from '../../../../shared/accounts/instance'
import { computed, ref, shallowRef, watch } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { Turn } from '../../../../shared/harness/turns'
import { runViews as tabs, type RunView } from '../../../../shared/harness/trace'
import type { TurnRow } from '../../../../shared/harness/turns'
import { pricesFor } from '../../../../shared/harness/metrics'
import { priceTableOf } from '../../costs/money'
import { useCostPricesStore } from '../../stores/cost-prices'
import RunMetrics from './RunMetrics.vue'
import HarnessFlow from './HarnessFlow.vue'
import RunFiles from './RunFiles.vue'
import RunCost from './RunCost.vue'
import RunCompare from './RunCompare.vue'
import RunTrends from './RunTrends.vue'
import RunMap from './RunMap.vue'
import RunReport from './RunReport.vue'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const props = defineProps<{
  turn: Turn
  baseline: Turn | undefined
  rows: TurnRow[]
  session: string
  terminal: boolean
  name: string
  date: string
  frozen: boolean
}>()
const emit = defineEmits<{ baseline: [value: Turn | undefined]; freeze: []; inspect: [key: string] }>()
const tab = defineModel<RunView>('panel', { required: true })
const group = ref<string>()
watch(
  () => props.turn.key,
  () => {
    group.value = undefined
  }
)
function drill(kind?: string) {
  show('trace')
  group.value = kind
}

const store = useCostPricesStore()
const rates = shallowRef<ReturnType<typeof priceTableOf>>()
watch(
  () => props.turn.provider,
  async (provider) => {
    if (!isClaudeInstance(provider)) return
    if (!store.prices) await store.load()
    if (store.prices) rates.value = priceTableOf({ prices: store.prices })
  },
  { immediate: true }
)
const estimate = computed(() => pricesFor(props.turn, rates.value))
function show(value: typeof tab.value) {
  group.value = undefined
  tab.value = value
  if (!['map', 'trends'].includes(value)) emit('freeze')
}
function inspect(key: string) {
  emit('inspect', key)
  tab.value = 'trace'
}
function remember() {
  emit('freeze')
  emit('baseline', props.turn)
}
</script>
<template>
  <article class="run-explorer">
    <div class="meta">{{ turn.provider }} · {{ c.turn }} {{ turn.ordinal }} · {{ date }}</div>
    <h2>{{ name }}</h2>
    <RunMetrics :turn="turn" :estimate="estimate?.total" />
    <nav class="views" :aria-label="c.title">
      <button v-for="item in tabs" :key="item" :aria-pressed="tab === item" @click="show(item)">{{ c[item] }}</button>
    </nav>
    <HarnessFlow
      v-if="tab === 'trace'"
      :key="turn.key"
      :turn="turn"
      :frozen="frozen"
      :group="group"
      @clear="group = undefined"
      @freeze="emit('freeze')"
    />
    <RunFiles v-else-if="tab === 'diff'" :key="turn.key" :turn="turn" />
    <RunCost v-else-if="tab === 'costs'" :turn="turn" :estimate="estimate" />
    <RunCompare
      v-else-if="tab === 'compare'"
      :key="turn.key"
      :turn="turn"
      :baseline="baseline"
      @remember="remember"
      @clear="emit('baseline', undefined)"
    />
    <RunTrends
      v-else-if="tab === 'trends'"
      :rows="rows"
      :selected="turn.key"
      :session="session"
      :terminal="terminal"
      @inspect="inspect"
    />
    <RunMap v-else-if="tab === 'map'" :turn="turn" :frozen="frozen" @trace="drill" />
    <RunReport v-else :key="turn.key" :turn="turn" />
  </article>
</template>
<style scoped>
.run-explorer {
  max-width: 980px;
  line-height: 1.55;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.meta {
  color: var(--muted);
}
h2 {
  font-size: 16px;
  margin: 4px 0 12px;
}
.views {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  border-bottom: 1px solid var(--line);
  margin: 0 0 18px;
}
.views button {
  color: var(--muted);
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  padding: 8px 0;
  font: inherit;
  cursor: pointer;
}
.views button:hover,
.views [aria-pressed='true'] {
  color: var(--text);
  border-color: var(--accent);
}
.run-explorer :deep(.caption) {
  color: var(--muted);
  font-size: 12px;
}
.run-explorer :deep(.measure) {
  display: flex;
  gap: 12px;
  justify-content: space-between;
  align-items: baseline;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}
.run-explorer :deep(.rail) {
  display: block;
  background: var(--line);
  height: 6px;
  border-radius: var(--radius-s);
  overflow: hidden;
}
.run-explorer :deep(.rail i) {
  display: block;
  background: var(--stage-teal);
  height: 100%;
}
@container (max-width:610px) {
  h2 {
    margin-bottom: 4px;
  }
  .views {
    gap: 0 12px;
    margin-bottom: 8px;
  }
  .views button {
    padding: 5px 0;
  }
}
</style>
