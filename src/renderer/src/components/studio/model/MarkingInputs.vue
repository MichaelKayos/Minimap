<script setup lang="ts">
import { computed } from 'vue'
import { markingFields, markingInputError } from '../../../../../shared/studio/marking-contract'
import { probeFacts, type MarkingProbe } from '../../../studio/marking-probe'
import { useModelRules } from '../../../composables/use-model-rules'

const props = defineProps<{ gap: number; hints?: Partial<Record<'top' | 'second', string>> }>()
const probe = defineModel<MarkingProbe>({ required: true })
const t = useModelRules()
const issue = computed(() => markingInputError(...probeFacts(probe.value), props.gap))
const fields = computed(() =>
  (['top', 'second'] as const).map((key) => {
    const params = markingFields[key]
    return {
      key,
      value: Number.isNaN(probe.value[key]) ? '' : probe.value[key],
      control: {
        ...params,
        max: key === 'second' && Number.isFinite(probe.value.top) ? probe.value.top : params.max,
        disabled: key === 'second' && probe.value.single
      }
    }
  })
)
function change(key: keyof MarkingProbe, event: Event) {
  const input = event.target as HTMLInputElement
  const value = input.type === 'checkbox' ? input.checked : input.valueAsNumber
  probe.value = { ...probe.value, [key]: value }
}
</script>
<template>
  <div class="examples">
    <label v-for="{ key, control, value } in fields" :key="key">
      {{ t[key] }}
      <input
        v-bind="control"
        :value="value"
        :aria-label="t[key]"
        :aria-invalid="issue === key"
        @input="change(key, $event)"
      />
      <small v-if="hints">{{ hints[key] }}</small>
    </label>
    <label
      ><input type="checkbox" :checked="probe.single" @change="change('single', $event)" />
      {{ t.explanation.single }}</label
    >
    <label
      ><input v-bind="markingFields.keyed" :checked="probe.keyed" @change="change('keyed', $event)" />
      {{ t.keyed }}</label
    >
  </div>
  <p v-if="probe.single">{{ t.explanation.noSecond }}</p>
</template>
<style scoped>
.examples,
label {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.examples {
  gap: 12px 20px;
}
input[type='number'] {
  width: 5.5em;
}
p,
small {
  color: var(--muted);
}
</style>
