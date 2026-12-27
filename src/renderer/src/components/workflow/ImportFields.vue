<script setup lang="ts">
/** „Felder“: aus welchen Schlüsseln der Frontmatter der Import liest, einklappbar und vorbelegt. */
import { computed, useId } from 'vue'
import type { ImportFields } from '../../../../shared/workflow/import/mapping'
import { useMessages } from '../../composables/use-i18n'
import { fieldKeys, fieldsSummary, type FieldKey } from '../../workflow/requirements-import'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ fields: ImportFields; open: boolean }>()
const emit = defineEmits<{ field: [key: FieldKey, value: string]; toggle: [open: boolean] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.requirementsImport.fields)
const id = useId()
/** Zugeklappt steht die Wahl hinter der Überschrift, in der Reihenfolge der Felder. */
const values = computed(() => fieldsSummary(props.fields))
/** Die Beschriftung je Feld; das Feld des Titels heißt im Katalog `name` (`title` ist die Überschrift). */
const label = (key: FieldKey): string => (key === 'title' ? words.value.name : words.value[key])

const toggled = (event: Event): void => emit('toggle', (event.target as HTMLDetailsElement).open)
const changed = (key: FieldKey, event: Event): void => {
  const input = event.target as HTMLInputElement
  emit('field', key, input.value)
  // Ein leerer Name gilt nicht: Das Feld zeigt wieder den gewählten.
  input.value = props.fields[key]
}
</script>

<template>
  <details class="import-fold" :open="open" @toggle="toggled">
    <summary class="import-summary fold">
      <AppIcon name="right" class="small chev import-chev" />{{ words.title }}
      <span v-if="!open" class="import-summary-values">{{ values }}</span>
    </summary>
    <!-- Nur offen im DOM: Der Dialog gibt sonst einem verborgenen Feld den Fokus. -->
    <div v-if="open" class="import-field-grid">
      <label v-for="key in fieldKeys" :key="key" class="field" :for="`${id}-${key}`">
        <span class="caption">{{ label(key) }}</span>
        <input
          :id="`${id}-${key}`"
          class="import-field-input"
          type="text"
          autocomplete="off"
          spellcheck="false"
          maxlength="200"
          :value="fields[key]"
          @change="changed(key, $event)"
        />
      </label>
    </div>
  </details>
</template>
