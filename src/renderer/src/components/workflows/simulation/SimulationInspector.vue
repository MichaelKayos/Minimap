<script setup lang="ts">
import SimulationValues from './SimulationValues.vue'
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import type { useWorkflowSimulation } from '../../../composables/use-workflow-simulation'
const props = defineProps<{ simulation: ReturnType<typeof useWorkflowSimulation>; selectedId: string | undefined }>()
const emit = defineEmits<{ focus: [id: string] }>()
const {
  variables,
  examples,
  name,
  revision,
  state,
  run,
  points,
  breakpoint,
  action,
  ready,
  sample,
  playing,
  statuses
} = props.simulation
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.simulation)
const canRevise = computed(() => ready.value && !playing.value && revision.value)
</script>
<template>
  <strong>{{ sample ? labels.sample : labels.testData }}</strong>
  <button
    v-if="selectedId"
    type="button"
    class="button"
    :aria-pressed="points.has(selectedId)"
    data-sim="breakpoint"
    @click="breakpoint(selectedId)"
  >
    {{ labels.breakpoint }}
  </button>
  <button v-if="run?.incident" type="button" class="button primary" data-sim="resolve" @click="action('resolve')">
    {{ labels.resolve[run.incident] }}
  </button>
  <button v-if="canRevise" class="button" type="button" data-sim="revise" @click="action('revise')">
    {{ labels.revise }} · {{ name(canRevise) }}
  </button>
  <template v-if="state">
    <span data-sim="revision">{{ labels.revision }} {{ state.revision }}</span>
    <strong>{{ labels.current }}</strong>
    <button
      v-for="item in state.pending"
      :key="item.invocationId"
      type="button"
      class="button quiet"
      :data-pending="item.nodeId"
      @click="emit('focus', item.nodeId)"
    >
      {{ name(item.nodeId) }} · {{ statuses[item.nodeId] }}
    </button>
    <SimulationValues :simulation="simulation" />
    <details>
      <summary>{{ labels.history }}</summary>
      <button v-for="id in state.completed" :key="id" class="button quiet" type="button" @click="emit('focus', id)">
        {{ name(id) }} · {{ statuses[id] }}
      </button>
    </details>
  </template>
  <details v-if="variables.length">
    <summary>{{ t.workflows.canvas.fields.example }}</summary>
    <p class="hint">{{ labels.variablesHint }}</p>
    <label v-for="field in variables" :key="field.key" class="field"
      ><span class="caption">{{ field.key }} · {{ t.workflows.canvas.fields.types[field.type] }}</span>
      <input
        :value="examples.get(field.key)"
        autocomplete="off"
        @input="examples.set(field.key, ($event.target as HTMLInputElement).value)"
      />
    </label>
  </details>
</template>
<style scoped>
button {
  white-space: normal;
  overflow-wrap: anywhere;
  flex-shrink: 0;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
[aria-pressed='true'] {
  color: var(--accent);
  background: var(--accent-bg);
}
</style>
