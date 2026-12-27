<script setup lang="ts">
/**
 * Die Gewichte der Entscheidungsmatrix (agent-driven-interactions/44): je Kriterium ein nativer Schieberegler von 0
 * bis 5, vorbelegt mit dem Gewicht des Agenten; ein geändertes Gewicht steht als Wort neben dem ursprünglichen. Eine
 * Änderung ist nur lokale Auswahl und ordnet die berechnete Rangfolge neu, nie die Wahl.
 */
import { computed, useId } from 'vue'
import type { ComposeValues } from '../../../../shared/interactions/quick/compose-tree'
import { MATRIX_SCORE } from '../../../../shared/interactions/quick/compose-matrix'
import { useMessages } from '../../composables/use-i18n'
import { weightRows, withWeight, type WeightsLeaf } from '../../interactions/matrix-view'

const props = defineProps<{ leaf: WeightsLeaf; values: ComposeValues | undefined; disabled?: boolean }>()
const emit = defineEmits<{ pick: [value: string[]] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.review.matrix)
const id = useId()
const rows = computed(() => weightRows(props.leaf, props.values))
const word = (value: number, original: number) =>
  value === original ? String(value) : words.value.changed(value, original)

function changed(criterionId: string, event: Event): void {
  if (!(event.target instanceof HTMLInputElement) || props.disabled) return
  const next = withWeight(props.leaf, props.values, criterionId, Number(event.target.value))
  if (next) emit('pick', next)
}
</script>

<template>
  <fieldset class="weights-field" data-test="matrix-weights" :disabled="disabled">
    <legend>{{ words.weights }}</legend>
    <div v-for="(row, index) in rows" :key="row.id" class="weight" :data-criterion="row.id">
      <label :for="`${id}-${index}`" dir="auto">{{ row.label }}</label>
      <input
        :id="`${id}-${index}`"
        type="range"
        :min="MATRIX_SCORE.min"
        :max="MATRIX_SCORE.max"
        step="1"
        :value="row.value"
        :aria-valuetext="word(row.value, row.original)"
        @change="changed(row.id, $event)"
      />
      <output :for="`${id}-${index}`" :class="{ quiet: row.value === row.original }">
        {{ word(row.value, row.original) }}
      </output>
    </div>
  </fieldset>
</template>

<style scoped>
.weights-field {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 4px;
  padding: 0;
}

.weight {
  display: grid;
  grid-template-columns: minmax(8ch, 1fr) minmax(8ch, 2fr) 9ch;
  align-items: center;
  gap: 4px 12px;
  min-width: 0;
}

label {
  overflow-wrap: anywhere;
}

input {
  width: 100%;
  accent-color: var(--accent);
}

output {
  font-variant-numeric: tabular-nums;
}

.quiet {
  color: var(--muted);
}
</style>
