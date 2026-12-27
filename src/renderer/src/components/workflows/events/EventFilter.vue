<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { eventTexts, type FilterRow } from '../../../workflows/event-names'

// Ein Feld des Filters: bekannte Werte als Auswahl, sonst Text, mit Vorschlägen, wo das Projekt welche kennt.
const props = defineProps<{ row: FilterRow }>()
defineEmits<{ change: [value: string] }>()
const id = useId()
const texts = computed(eventTexts)
const list = computed(() => (props.row.options.length ? id : undefined))
/** Der getippte Text bis zum Verlassen des Felds: Zeichnet die Ansicht vorher neu, etwa mit den Labels, bleibt er. */
const typed = ref(props.row.value)
watch(
  () => props.row.value,
  (value) => (typed.value = value)
)
</script>
<template>
  <label class="field"
    ><span class="caption">{{ row.label }}</span>
    <select
      v-if="row.kind === 'select'"
      :value="row.value"
      :data-where="row.name"
      @change="$emit('change', ($event.target as HTMLSelectElement).value)"
    >
      <option value="">{{ texts.any }}</option>
      <option v-for="option in row.options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
    <input v-else v-model="typed" :data-where="row.name" :list="list" @change="$emit('change', typed)" />
    <datalist v-if="row.kind === 'text' && list" :id="list">
      <option v-for="option in row.options" :key="option.value" :value="option.value" />
    </datalist>
  </label>
</template>
