<script setup lang="ts">
import { computed } from 'vue'
import { useWorkflowServiceFields, type ServiceFieldProps } from '../../../composables/use-workflow-service-fields'
import { setting } from '../../../workflows/forms'

const props = defineProps<ServiceFieldProps>()
const emit = defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const { labels, raw, previous } = useWorkflowServiceFields(props)
const external = computed(() => raw.value['kind'] === 'http')
const timeout = computed(() => setting(raw.value, 'timeoutMs') || (external.value ? 30000 : 60000))

function update(key: 'timeoutMs' | 'compensates', event: Event) {
  const value = (event.target as HTMLInputElement | HTMLSelectElement).value
  const next = { ...raw.value }
  if (key === 'timeoutMs') next['timeoutMs'] = Number(value)
  else if (value) next['compensates'] = value
  else delete next['compensates']
  emit('patch', { action: next })
}
</script>
<template>
  <label class="field"
    ><span class="caption">{{ labels.timeout }}</span>
    <input
      name="service-timeout"
      type="number"
      min="1"
      :max="external ? 120000 : undefined"
      :value="timeout"
      @change="update('timeoutMs', $event)"
    />
  </label>
  <label class="field"
    ><span class="caption">{{ labels.compensates }}</span>
    <select name="compensates" :value="setting(raw, 'compensates')" @change="update('compensates', $event)">
      <option value="">{{ labels.none }}</option>
      <option v-for="item in previous" :key="item.id" :value="item.id">{{ item.title }}</option>
    </select>
  </label>
  <p v-if="raw['compensates'] && !external" class="hint">{{ labels.confirm }}</p>
</template>
