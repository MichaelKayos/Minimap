<script setup lang="ts">
import { computed, ref, shallowRef, onBeforeUnmount } from 'vue'
import { api } from '../../app/api'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { TurnRow } from '../../../../shared/harness/turns'
import { totals } from '../../../../shared/harness/metrics'
import { formatUsd } from '../../costs/format'
const props = defineProps<{ session: string }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const busy = ref(false)
const failed = ref(false)
const summary = shallowRef<ReturnType<typeof totals>>()
const models = shallowRef<{ name: string; stats: ReturnType<typeof totals> }[]>([])
let alive = true
onBeforeUnmount(() => {
  alive = false
})
async function history() {
  const rows: TurnRow[] = []
  let through: number | undefined
  while (alive) {
    const result = await api.harnessDetails.turns({
      session: props.session,
      rowsOnly: true,
      ...(through && { through })
    })
    if (!result) return
    rows.push(...result.rows)
    if (!result.more) return rows
    const end = result.rows.at(-1)?.ordinal
    if (!end || end < 2 || end >= (through ?? Infinity)) return
    through = end - 1
  }
}
async function load() {
  busy.value = true
  failed.value = false
  summary.value = undefined
  try {
    const rows = await history()
    if (rows) {
      summary.value = totals(rows)
      const groups = new Map<string, TurnRow[]>()
      for (const row of rows) {
        const key = row.metrics?.model || row.provider
        const list = groups.get(key) ?? []
        list.push(row)
        groups.set(key, list)
      }
      models.value = Array.from(groups, ([name, list]) => ({ name, stats: totals(list) }))
    } else failed.value = true
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <details @toggle="!summary && !busy && load()">
    <summary>{{ c.sessionLog }}</summary>
    <div v-if="summary">
      <div class="measure">{{ c.progress }}<b>{{ summary.done }} / {{ summary.count }}</b></div>
      <div class="measure" v-for="group in models" :key="group.name">
        <strong>{{ group.name }}</strong><span>{{ c.turn }} · {{ group.stats.count }}</span>
        <span
          >{{ c.priced }} · {{ group.stats.priced }} ·
          {{ group.stats.priced ? formatUsd(group.stats.cost) : c.unknown }}</span
        >
      </div>
    </div>
    <p v-if="failed" role="alert">{{ c.error }}</p>
    <button class="button small" :disabled="busy" @click="load">{{ busy ? c.loading : c.refreshSummary }}</button>
  </details>
</template>
<style scoped>
details {
  border-bottom: 1px solid var(--line);
  margin-bottom: 14px;
  padding-bottom: 10px;
}
summary {
  cursor: pointer;
  color: var(--accent);
}
button {
  margin-top: 8px;
}
.measure {
  flex-wrap: wrap;
}
</style>
