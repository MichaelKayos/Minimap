<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { coreEventNames } from '../../../../../shared/contract/events'
import { filterFields } from '../../../../../shared/workflows/trigger-events'
import { asObject } from '../../../../../shared/util/as-object'

// Ein Ereignis des Katalogs (wie `list_events`) mit einem Wort je Feld der Nutzlast als Filter (architecture/129).
const props = defineProps<{ raw: Record<string, unknown> }>()
const emit = defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor.triggers)
const name = computed(() => String(props.raw['event'] ?? ''))
const where = computed(() => asObject(props.raw['where']))
const fields = computed(() => filterFields(name.value))
function choose(next: string) {
  emit('patch', { event: next, where: undefined })
}
function filter(field: string, value: string) {
  const next: Record<string, unknown> = { ...where.value, [field]: value.trim() }
  if (!value.trim()) delete next[field]
  emit('patch', { where: Object.keys(next).length ? next : undefined })
}
</script>
<template>
  <label class="field"
    ><span class="caption">{{ l.event }}</span>
    <select :value="name" data-trigger="event" @change="choose(($event.target as HTMLSelectElement).value)">
      <option v-for="option in coreEventNames" :key="option" :value="option">{{ option }}</option>
    </select></label
  >
  <label v-for="field in fields" :key="field" class="field"
    ><span class="caption">{{ l.where }} · {{ field }}</span
    ><input
      :value="typeof where[field] === 'string' ? where[field] : ''"
      :data-where="field"
      @change="filter(field, ($event.target as HTMLInputElement).value)"
  /></label>
</template>
