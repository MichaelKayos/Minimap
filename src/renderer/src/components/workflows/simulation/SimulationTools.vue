<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import type { useWorkflowSimulation } from '../../../composables/use-workflow-simulation'
import { scenarios } from '../../../workflows/simulation'
const props = defineProps<{ simulation: ReturnType<typeof useWorkflowSimulation> }>()
const { scenario, speed, playing, ready, paused, play, pause, step, reset, stopped, state, run, error } =
  props.simulation
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.simulation)
const canAdvance = computed(() => ready.value || paused.value)
const status = computed(() => {
  if (error.value) return labels.value[error.value]
  if (run.value?.incident) return labels.value.scenarios[run.value.incident]
  if (stopped.value) return labels.value.stopped
  return state.value ? labels.value.states[state.value.status] : ''
})
</script>
<template>
  <div class="controls">
    <select v-model="scenario" name="scenario" :aria-label="labels.scenario">
      <option v-for="option in scenarios" :key="option" :value="option">{{ labels.scenarios[option] }}</option>
    </select>
    <select v-model.number="speed" :aria-label="labels.speed">
      <option v-for="rate in [0.5, 1, 2, 4]" :key="rate" :value="rate">{{ rate }}×</option>
    </select>
    <button v-if="playing" class="button" type="button" @click="pause">{{ labels.pause }}</button>
    <button v-else class="button" type="button" :disabled="!canAdvance || stopped" @click="play">
      {{ labels.play }}
    </button>
    <button class="button" type="button" :disabled="!canAdvance" data-sim="step" @click="step">
      {{ labels.step }}
    </button>
    <button class="button quiet" type="button" @click="reset">{{ labels.reset }}</button>
    <span role="status">{{ status }}</span>
  </div>
</template>
<style scoped>
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
}
select {
  max-width: 100%;
}
</style>
