<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import type { useWorkflowSimulation } from '../../../composables/use-workflow-simulation'
import { editSimulationValue } from '../../../workflows/simulation-values'

const props = defineProps<{ simulation: ReturnType<typeof useWorkflowSimulation> }>()
const { run, state, stopped, paused, playing, variables } = props.simulation
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.simulation)
const invalid = ref<string>()
const editable = computed(() => !playing.value && (paused.value || stopped.value))
const values = computed(() =>
  Object.entries(state.value?.values ?? {}).map(([key, value]) => ({
    key,
    value,
    type: variables.value.find((field) => field.key === key)?.type
  }))
)
watch(run, () => {
  invalid.value = undefined
})
function update(key: string, value: string) {
  if (!run.value || !editable.value) return
  const changed = editSimulationValue(run.value, key, value, stopped.value)
  if (!changed) {
    invalid.value = key
    return
  }
  invalid.value = undefined
  run.value = changed
}
</script>
<template>
  <details open>
    <summary>{{ labels.variables }}</summary>
    <template v-for="item in values" :key="item.key">
      <label v-if="editable && item.type" class="field">
        <span class="caption">{{ item.key }} · {{ t.workflows.canvas.fields.types[item.type] }}</span>
        <input
          :value="item.value"
          :aria-invalid="invalid === item.key"
          autocomplete="off"
          @change="update(item.key, ($event.target as HTMLInputElement).value)"
        />
      </label>
      <p v-else class="hint">{{ item.key }} · {{ item.value }}</p>
    </template>
    <p v-if="invalid" role="alert" class="error">{{ labels.missing }}</p>
  </details>
</template>
<style scoped>
summary {
  cursor: pointer;
  font-weight: 600;
}
input {
  min-width: 0;
}
</style>
