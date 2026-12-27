<script setup lang="ts">
/**
 * Die Eigenschaften der Stilauswahl (agent-driven-interactions/47): Aufbau, Farbwelt, Schrift und Abstände
 * unabhängig wählen und je einzeln fixieren. Eine fixierte Eigenschaft ist gesperrt und trägt ihren Zustand als
 * Wort; „Weitere Variante“ ändert nur eine freie Eigenschaft, „Zurücksetzen“ nur die freien.
 */
import { computed, useId } from 'vue'
import {
  STYLE_PROPERTIES,
  STYLE_VALUES,
  type StyleLook,
  type StyleProperty
} from '../../../../shared/interactions/quick/style'
import { useMessages } from '../../composables/use-i18n'
import { valueWord } from '../../interactions/style-view'

const props = defineProps<{ look: StyleLook; locked: readonly StyleProperty[]; disabled?: boolean }>()
const emit = defineEmits<{
  property: [property: StyleProperty, value: string]
  lock: [property: StyleProperty]
  variant: []
  reset: []
}>()

const t = useMessages()
const base = useId()
const words = computed(() => t.value.interactions.style)
const allLocked = computed(() => props.locked.length === STYLE_PROPERTIES.length)

const rows = computed(() =>
  STYLE_PROPERTIES.map((property) => ({
    property,
    name: words.value.properties[property],
    fixed: props.locked.includes(property),
    options: STYLE_VALUES[property].map((value) => ({ value, label: valueWord(t.value.interactions, property, value) }))
  }))
)

function changed(property: StyleProperty, event: Event): void {
  if (event.target instanceof HTMLSelectElement) emit('property', property, event.target.value)
}
</script>

<template>
  <div class="style-controls" data-test="style-controls">
    <div v-for="row in rows" :key="row.property" class="property" :data-test="`style-property-${row.property}`">
      <label :for="`${base}-${row.property}`" class="name">{{ row.name }}</label>
      <select
        :id="`${base}-${row.property}`"
        :value="look[row.property]"
        :disabled="disabled || row.fixed"
        @change="changed(row.property, $event)"
      >
        <option v-for="option in row.options" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
      <span class="state" data-test="style-lock-state">{{ row.fixed ? words.locked : words.free }}</span>
      <button
        type="button"
        class="button quiet"
        :aria-pressed="row.fixed"
        :aria-label="words.lockName(row.name)"
        :disabled="disabled"
        data-test="style-lock"
        @click="emit('lock', row.property)"
      >
        {{ row.fixed ? words.unlock : words.lock }}
      </button>
    </div>
    <div class="actions">
      <button type="button" class="button quiet" :disabled="disabled" data-test="style-reset" @click="emit('reset')">
        {{ words.reset }}
      </button>
      <button
        type="button"
        class="button quiet"
        :disabled="disabled || allLocked"
        data-test="style-variant"
        @click="emit('variant')"
      >
        {{ words.variant }}
      </button>
      <span v-if="allLocked" class="state">{{ words.allLocked }}</span>
    </div>
  </div>
</template>

<style scoped>
.style-controls {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
  gap: 10px 16px;
  min-width: 0;
}
.property {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  grid-template-areas:
    'name state lock'
    'select select select';
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
}
.name {
  grid-area: name;
  font-weight: 600;
}
select {
  grid-area: select;
  min-width: 0;
}
.state {
  grid-area: state;
  color: var(--muted);
  font-size: var(--text-s);
}
.property button {
  grid-area: lock;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  align-items: center;
  gap: 8px;
}
</style>
