<script setup lang="ts">
import ServiceTestResult from './ServiceTestResult.vue'
import RunEvidence from './RunEvidence.vue'
import PendingDecisions from './PendingDecisions.vue'
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import type { MonitoredRun } from '../../../../../shared/contract/workflow-runs'
import type { WorkflowCheckpoint } from '../../../../../shared/workflows/journal'
import { activity, taskName, consumption, runReport } from '../../../workflows/run-report'
const props = defineProps<{ item: MonitoredRun; point: WorkflowCheckpoint }>()
defineEmits<{ focus: [id: string]; select: [sequence: number] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor)
const run = computed(() => props.item.run)
const state = computed(() => props.point.state)
const links = ref<{ format: 'json' | 'markdown'; url: string; name: string }[]>([])
watch(
  () => [props.item, t.value] as const,
  (_, __, cleanup) => {
    const report = runReport(props.item, t.value.workflows)
    const next = (['json', 'markdown'] as const).map((format) => ({
      format,
      name: props.item.run.runId + (format === 'json' ? '.json' : '.md'),
      url: URL.createObjectURL(
        new Blob([report[format]], { type: format === 'json' ? 'application/json' : 'text/markdown' })
      )
    }))
    links.value = next
    cleanup(() => next.forEach((link) => URL.revokeObjectURL(link.url)))
  },
  { immediate: true }
)
</script>
<template>
  <section class="run-inspector">
    <PendingDecisions :run="run" :point="point" />
    <ServiceTestResult :run="run" :point="point" />
    <RunEvidence :run="run" :point="point" />
    <strong>{{ l.open }}</strong>
    <span v-if="!state.pending.length" class="hint">{{ l.none }}</span>
    <button
      v-for="p in state.pending"
      :key="p.invocationId"
      type="button"
      class="button quiet"
      @click="$emit('focus', p.nodeId)"
    >
      {{ taskName(run, p.nodeId) }} {{ p.itemId }} · {{ t.workflows.canvas.simulation.states[p.status] }}
    </button>
    <details open>
      <summary>{{ l.trace }}</summary>
      <button
        v-for="event in run.checkpoints"
        :key="event.sequence"
        type="button"
        class="step button quiet"
        :aria-pressed="event.sequence === point.sequence"
        @click="$emit('select', event.sequence)"
      >
        <time :datetime="new Date(event.at).toISOString()">{{ new Date(event.at).toLocaleTimeString() }}</time>
        <span>{{ activity(run, event, t.workflows) }}</span>
      </button>
    </details>
    <details>
      <summary>{{ l.data }}</summary>
      <dl>
        <template v-for="(value, key) in state.values" :key="key"
          ><dt>{{ key }}</dt>
          <dd>{{ value }}</dd></template
        >
      </dl>
    </details>
    <details>
      <summary>{{ l.resources }}</summary>
      <div v-for="usage in item.usage" :key="usage.invocationId">
        <strong>{{ taskName(run, usage.nodeId) }}</strong>
        <p>{{ l.estimated }} · {{ consumption(usage.estimate, l) }}</p>
        <p>{{ l.measured }} · {{ consumption(usage.measured, l) }}</p>
      </div>
    </details>
    <details v-if="run.approved">
      <summary>{{ l.approval }}</summary>
      <p v-for="grant in run.approved.permissions" :key="grant.key">
        {{ l.rights[grant.right] }} · {{ grant.target }} · {{ grant.nodeIds.map((id) => taskName(run, id)).join(', ') }}
      </p>
    </details>
    <div v-if="run.source">{{ l.origin }} · {{ run.source.runId }} · {{ l.snapshot }} {{ run.source.sequence }}</div>
    <strong>{{ l.report }}</strong>
    <div>
      <a v-for="link in links" :key="link.format" class="button" :download="link.name" :href="link.url">{{
        l[link.format]
      }}</a>
    </div>
  </section>
</template>
<style scoped>
.run-inspector {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
.run-inspector .button {
  white-space: normal;
  height: auto;
  justify-content: flex-start;
  text-align: left;
}
details {
  border-top: 1px solid var(--line);
  padding-top: 8px;
}
summary {
  cursor: pointer;
  font-weight: 600;
  margin-bottom: 8px;
}
time {
  flex: none;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.step {
  display: flex;
  gap: 8px;
  width: 100%;
}
.step[aria-pressed='true'] {
  background: var(--accent-bg);
  color: var(--accent);
}
dd {
  margin: 2px 0 8px;
  color: var(--muted);
}
a + a {
  margin-left: 6px;
}
</style>
