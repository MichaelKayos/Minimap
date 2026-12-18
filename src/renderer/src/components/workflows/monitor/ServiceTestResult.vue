<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { taskName } from '../../../workflows/run-report'
import type { WorkflowRun, WorkflowCheckpoint } from '../../../../../shared/workflows/journal'
const props = defineProps<{ run: WorkflowRun; point: WorkflowCheckpoint }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.evidence)
const duration = computed(() => Math.max(0, props.point.at - (props.run.checkpoints[0]?.at ?? props.point.at)))
const results = computed(() =>
  Object.entries(props.point.state.values).filter(([key]) => key.startsWith(props.run.testNodeId + '.'))
)
</script>
<template>
  <section v-if="run.testNodeId" class="single-test">
    <strong>{{ labels.test }} · {{ taskName(run, run.testNodeId) }}</strong>
    <p>{{ labels.duration }} · {{ duration }} {{ labels.milliseconds }}</p>
    <strong>{{ labels.results }} · {{ t.workflows.canvas.simulation.states[point.state.status] }}</strong>
    <p v-for="[key, value] in results" :key="key">{{ key }} · {{ value }}</p>
    <p v-if="!results.length" class="hint">{{ labels.none }}</p>
  </section>
</template>
