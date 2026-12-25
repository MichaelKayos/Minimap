<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { startFields } from '../../../../../shared/workflows/autopilots/form'
import { fittingPayload } from '../../../../../shared/workflows/trigger-inputs'
import { fieldLabel } from '../../../workflows/event-names'
import { asObject } from '../../../../../shared/util/as-object'

// Je Startfeld ein passendes Feld der Nutzlast (workflows/72). Eine Zuordnung, die nicht mehr passt, bleibt sichtbar,
// auch wenn ihr Startfeld fehlt: Nur so lässt sie sich lösen.
const props = defineProps<{ raw: Record<string, unknown>; settings: unknown }>()
const emit = defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor.triggers)
const event = computed(() => String(props.raw['event'] ?? ''))
const inputs = computed(() => asObject(props.raw['inputs']))
const rows = computed(() => {
  const fields = startFields({ settings: asObject(props.settings) })
  const names = new Set([...fields.map((field) => field.name), ...Object.keys(inputs.value)])
  return [...names].map((name) => {
    const field = fields.find((item) => item.name === name)
    const value = String(inputs.value[name] ?? '')
    const fitting = field ? fittingPayload(event.value, field) : []
    return { name, value, options: value && !fitting.includes(value) ? [...fitting, value] : fitting }
  })
})
function assign(name: string, source: string) {
  const next: Record<string, unknown> = { ...inputs.value, [name]: source }
  if (!source) delete next[name]
  emit('patch', { inputs: Object.keys(next).length ? next : undefined })
}
</script>
<template>
  <label v-for="row in rows" :key="row.name" class="field"
    ><span class="caption">{{ l.input }} · {{ row.name }}</span>
    <select
      :value="row.value"
      :data-input="row.name"
      @change="assign(row.name, ($event.target as HTMLSelectElement).value)"
    >
      <option value="">{{ l.unmapped }}</option>
      <option v-for="option in row.options" :key="option" :value="option">{{ fieldLabel(event, option) }}</option>
    </select></label
  >
</template>
