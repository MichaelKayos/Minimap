<script setup lang="ts">
import { computed } from 'vue'
import { setting, type FormRow, type fieldSources } from '../../../workflows/forms'
import { useMessages } from '../../../composables/use-i18n'
const props = defineProps<{ row: FormRow; sources: ReturnType<typeof fieldSources> | undefined }>()
const emit = defineEmits<{ value: [raw: string]; binding: [name: string]; pick: [] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.fields)
const protectedValue = computed(() => props.row['secret'] || props.row['sensitive'] || props.row['secretRef'])
const showFile = computed(() => !protectedValue.value && props.row.type === 'file')
const showChoices = computed(() => !protectedValue.value && props.sources)
const choices = computed(() => props.sources?.filter((s) => s.type === props.row.type))
</script>
<template>
  <p v-if="protectedValue" class="hint">{{ labels.protected }}</p>

  <label v-if="showChoices" class="field"
    ><span class="caption">{{ labels.binding }}</span>
    <select :value="row.binding ?? ''" @change="emit('binding', ($event.target as HTMLSelectElement).value)">
      <option value="">{{ t.workflows.canvas.none }}</option>
      <option v-for="source in choices" :key="source.key" :value="source.key">
        {{ source.key }}
      </option>
    </select>
  </label>
  <label v-if="!protectedValue" class="field"
    ><span class="caption">{{ labels.value }}</span>
    <select
      v-if="row.type === 'boolean'"
      :value="String(row['default'] ?? '')"
      @change="emit('value', ($event.target as HTMLSelectElement).value)"
    >
      <option value="">{{ t.workflows.canvas.none }}</option>
      <option v-for="v in [true, false]" :key="String(v)" :value="String(v)">{{ String(v) }}</option>
    </select>
    <input v-else :value="setting(row, 'default')" @change="emit('value', ($event.target as HTMLInputElement).value)" />
  </label>
  <button v-if="showFile" type="button" class="button" @click="emit('pick')">
    {{ labels.findFile }}
  </button>
</template>
