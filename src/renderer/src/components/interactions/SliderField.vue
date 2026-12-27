<script setup lang="ts">
/**
 * Das Blatt „Slider“ im Compose-Baum (agent-driven-interactions/11): ein nativer Schieberegler auf dem Raster des
 * Agenten; Pfeiltasten, Bild und Pos1/Ende verschieben ihn. Solange der Nutzer ihn nicht bewegt hat, ist er
 * „Nicht gesetzt“ (keine Vorauswahl); auch Pos1 oder ein Klick am Minimum setzt ihn. Der Wert steht immer auch als Wort daneben.
 */
import { computed, useId } from 'vue'
import type { ComposeLeaf } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ leaf: ComposeLeaf & { kind: 'slider' }; value?: number | undefined; disabled?: boolean }>()
const emit = defineEmits<{ pick: [value: number] }>()

const t = useMessages()
const id = useId()
const word = computed(() =>
  props.value === undefined
    ? t.value.interactions.compose.unset
    : t.value.interactions.compose.amount(props.value, props.leaf.unit)
)

function changed(event: Event): void {
  if (event.target instanceof HTMLInputElement && !props.disabled) emit('pick', Number(event.target.value))
}

const RANGE_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']
/** Noch nicht gesetzt, steht der Regler am Minimum: Pos1 oder ein Klick dort ändert nichts, setzt aber den Wert. */
function touched(event: Event): void {
  const key = event instanceof KeyboardEvent ? event.key : 'click'
  if (props.value === undefined && (key === 'click' || RANGE_KEYS.includes(key))) changed(event)
}
</script>

<template>
  <div class="slider-field" data-test="leaf-slider">
    <label :for="id" dir="auto">
      {{ leaf.label }}<span v-if="leaf.optional" class="quiet"> · {{ t.interactions.compose.optional }}</span>
    </label>
    <input
      :id="id"
      type="range"
      :min="leaf.min"
      :max="leaf.max"
      :step="leaf.step ?? 1"
      :value="value ?? leaf.min"
      :aria-valuetext="word"
      :disabled="disabled"
      @change="changed"
      @keyup="touched"
      @click="touched"
    />
    <output :for="id" :class="{ quiet: value === undefined }">{{ word }}</output>
  </div>
</template>

<style scoped>
.slider-field {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 12px;
  min-width: 0;
}

label {
  grid-column: 1 / -1;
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
