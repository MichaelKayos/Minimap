<script setup lang="ts">
import { computed } from 'vue'
import type { RoutineRow, RoutineProvider } from '../../../../../shared/remote/routines'
import { useRemoteText } from '../../composables/use-remote-text'
import GroupTitle from '../ui/GroupTitle.vue'
const t = useRemoteText()
const words = computed(() => t.value.routines)

function author({
  provider,
  agent,
  model,
  capabilityProfile
}: {
  provider?: RoutineProvider | undefined
  agent: string
  model?: string | undefined
  capabilityProfile?: RoutineRow['config']['capabilityProfile']
}) {
  const name = t.value.agents.providers[provider ?? 'claude-code']
  const label = capabilityProfile && t.value.agents.right[capabilityProfile]
  return [name, agent || model || words.value.defaultAgent, label].filter(Boolean).join(' · ')
}
const props = defineProps<{ row: RoutineRow }>()
const latest = computed(() => props.row.runs[0])
const lost = computed(() => latest.value?.status === 'storage')
const paused = computed(() => !props.row.config.enabled && props.row.config.trigger !== 'manual')
const schedule = computed(() => {
  const { trigger, time } = props.row.config
  const label = words.value.triggers[trigger]
  return trigger === 'daily' ? `${label} ${time}` : label
})
function period(run: RoutineRow['runs'][number]) {
  const start = new Date(run.started).toLocaleString()
  return run.ended === undefined ? start : `${start} – ${new Date(run.ended).toLocaleTimeString()}`
}
const retryHint = computed(() => {
  const run = latest.value
  if (!run || props.row.needsBinding || run.revision !== props.row.revision) return ''
  if (run.source === 'daily' && props.row.config.enabled) return words.value.dailyRetry
  return run.source === 'manual' ? words.value.manualRetry : ''
})
</script>
<template>
  <p class="text-sm text-muted wrap-anywhere">
    {{ schedule }} ·
    {{ author(row.config) }}
  </p>
  <p v-if="row.needsBinding" role="alert" class="mt-2 text-sm font-medium">{{ words.problem.rebind }}</p>
  <p v-else-if="paused" class="mt-2 text-sm text-muted">
    {{ words.pauseNote }}
  </p>
  <p class="my-3 whitespace-pre-wrap wrap-anywhere">{{ row.config.prompt }}</p>
  <details v-if="row.config.input">
    <summary class="min-h-11 cursor-pointer py-2">{{ words.given }}</summary>
    <p class="whitespace-pre-wrap wrap-anywhere">{{ row.config.input }}</p>
  </details>
  <p v-if="latest" role="status" class="text-sm font-medium" :class="lost ? 'text-error' : 'text-muted'">
    {{ words.latest }} · {{ words.status[latest.status] }}
  </p>
  <p v-else-if="!row.needsBinding" class="text-sm text-muted">{{ words.noRuns }}</p>
  <p v-if="latest?.status === 'folder-busy'" class="mt-1 text-sm text-muted">
    {{ words.busyNote }}
    {{ retryHint }}
  </p>
  <p v-if="row.suppressedAt !== undefined" class="mt-2 text-sm text-muted">
    {{ words.suppressed }} · {{ new Date(row.suppressedAt).toLocaleString() }}
  </p>
  <slot />
  <GroupTitle v-if="row.runs.length">{{ words.log }}</GroupTitle>
  <details v-for="run in row.runs" :key="run.id" class="py-1">
    <summary class="min-h-11 cursor-pointer py-2">
      {{ words.status[run.status] }} · {{ words.triggers[run.source] }}
      <span class="block text-sm text-muted">{{ period(run) }}</span>
    </summary>
    <p class="text-sm text-muted wrap-anywhere">{{ words.revision }} {{ run.revision }} · {{ author(run) }}</p>
    <p v-if="run.result" class="whitespace-pre-wrap wrap-anywhere">{{ run.result }}</p>
  </details>
</template>
