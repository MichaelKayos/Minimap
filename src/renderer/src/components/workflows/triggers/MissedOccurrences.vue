<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import type { Trigger } from '../../../../../shared/workflows/triggers'
import type { TriggerStatus } from '../../../../../shared/contract/workflow-runs'
const props = defineProps<{ row: TriggerStatus['entries'][number]; trigger: Trigger }>()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor.triggers)
const store = useWorkflowRunsStore()
const dates = computed(() => {
  const { trigger, row } = props
  if (trigger.kind !== 'schedule') return []
  return Array.from({ length: Math.min(trigger.limit, row.missed) }, (_, i) =>
    new Date(row.next + (row.missed - i - 1) * trigger.minutes * 60000).toLocaleString()
  )
})
</script>
<template>
  <details open>
    <summary>{{ l.missed }} · {{ row.missed }}</summary>
    <ol>
      <li v-for="date in dates" :key="date">{{ date }}</li>
    </ol>
    <button
      v-for="decision in ['skip', 'latest', 'bounded'] as const"
      :key="decision"
      class="button"
      type="button"
      :disabled="store.busy"
      @click="store.configure({ file: row.file, next: row.next, decision })"
    >
      {{ l[decision] }} {{ decision === 'bounded' ? dates.length : '' }}
    </button>
  </details>
</template>
