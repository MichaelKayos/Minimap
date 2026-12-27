<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  eventTexts,
  filterRows,
  withFilter,
  type FilterRow,
  type ProjectChoices,
  type Where
} from '../../../workflows/event-names'
import EventFilter from './EventFilter.vue'

// Je Feld der Nutzlast ein Filter (workflows/75). Offen stehen die gesetzten und die mit bekannten Werten, die übrigen
// liegen unter „Weitere Filter“.
const props = defineProps<{ event: string; where: Where; project: ProjectChoices }>()
const emit = defineEmits<{ filter: [where: Where | undefined] }>()
const rows = computed(() => filterRows(props.event, props.where, props.project))
/** Beim Öffnen und je Ereignis festgelegt: Ein Feld springt nicht unter dem Cursor weg, wenn es einen Wert bekommt. */
const set = ref<readonly string[]>([])
watch(
  () => props.event,
  () => (set.value = Object.keys(props.where)),
  { immediate: true }
)
const isMain = (row: FilterRow) => row.known || set.value.includes(row.name)
const main = computed(() => rows.value.filter(isMain))
const more = computed(() => rows.value.filter((row) => !isMain(row)))
function change(field: string, value: string) {
  const next = withFilter(props.where, field, value)
  if (next !== props.where) emit('filter', next)
}
</script>
<template>
  <EventFilter v-for="row in main" :key="row.name" :row="row" @change="change(row.name, $event)" />
  <details v-if="more.length">
    <summary>{{ eventTexts().more }}</summary>
    <EventFilter v-for="row in more" :key="row.name" :row="row" @change="change(row.name, $event)" />
  </details>
</template>
