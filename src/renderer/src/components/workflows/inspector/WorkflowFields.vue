<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import {
  readRows,
  validRows,
  exampleValue,
  fieldTypes,
  type FormRow,
  type fieldSources
} from '../../../workflows/forms'
import WorkflowFieldValue from './WorkflowFieldValue.vue'
import FileSearch from '../../search/FileSearch.vue'

const props = defineProps<{ label: string; value: unknown; sources?: ReturnType<typeof fieldSources> }>()
const emit = defineEmits<{ change: [fields: FormRow[]] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.fields)
const rows = computed(() => readRows(props.value))
const picking = ref<number>()
function add() {
  if (!rows.value) return
  emit('change', [...rows.value, { name: '', type: 'string' }])
}
function update(index: number, patch: Partial<FormRow>) {
  const current = rows.value?.[index]
  if (!current || !rows.value) return
  const next = { ...current, ...patch }
  if (patch.type !== undefined) {
    delete next['default']
    delete next.binding
  }
  if (!next.binding) delete next.binding
  if (next['default'] === undefined) delete next['default']
  emit(
    'change',
    rows.value.map((row, i) => (i === index ? next : row))
  )
}
function setValue(index: number, raw: string) {
  const row = rows.value?.[index]
  if (!row) return
  const value = raw === '' ? undefined : (exampleValue(row.type, raw) ?? raw)
  update(index, { default: value })
}
function picked(path: string) {
  if (picking.value !== undefined) setValue(picking.value, path)
  picking.value = undefined
}
</script>
<template>
  <details>
    <summary>{{ label }} · {{ rows?.length ?? 0 }}</summary>
    <template v-if="rows">
      <div v-for="(row, index) in rows" :key="index" class="row">
        <label class="field"
          ><span class="caption">{{ labels.name }}</span>
          <input
            :value="row.name"
            @change="update(index, { name: ($event.target as HTMLInputElement).value.trim() })"
          />
        </label>
        <label class="field"
          ><span class="caption">{{ labels.type }}</span>
          <select
            :value="row.type"
            @change="update(index, { type: fieldTypes[($event.target as HTMLSelectElement).selectedIndex]! })"
          >
            <option v-for="type in fieldTypes" :key="type" :value="type">{{ labels.types[type] }}</option>
          </select>
        </label>
        <label class="check-toggle"
          ><input type="checkbox" :checked="row.required" @change="update(index, { required: !row.required })" />{{
            labels.required
          }}</label
        >
        <WorkflowFieldValue
          :row="row"
          :sources="sources"
          @pick="picking = index"
          @binding="update(index, { binding: $event })"
          @value="setValue(index, $event)"
        />
        <button
          type="button"
          class="button quiet"
          @click="
            emit(
              'change',
              rows.filter((_, i) => i !== index)
            )
          "
        >
          {{ labels.remove }}
        </button>
      </div>
      <p v-if="!validRows(rows)" class="error" role="alert">{{ labels.invalidFields }}</p>
      <button type="button" class="button" @click="add">{{ labels.add }}</button>
    </template>
    <p v-else class="error" role="alert">{{ labels.unreadable }}</p>
    <FileSearch v-if="picking !== undefined" @open="picked" @close="picking = undefined" />
  </details>
</template>
<style scoped>
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  margin-block: 8px;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
</style>
