<script setup lang="ts">
/**
 * Die Grundrichtungen der Stilauswahl (agent-driven-interactions/47) als native Optionsfelder: dieselben
 * Beispieldaten je Richtung, Wechsel mit Tab und Pfeiltasten. Ein Wechsel ist nur lokale Auswahl; er sendet nie.
 */
import { useId } from 'vue'
import type { StyleDirection } from '../../../../shared/interactions/quick/style'
import { useMessages } from '../../composables/use-i18n'
import StyleSpecimen from './StyleSpecimen.vue'

defineProps<{ directions: readonly StyleDirection[]; chosenId?: string | undefined; disabled?: boolean }>()
const emit = defineEmits<{ choose: [directionId: string] }>()

const t = useMessages()
const group = useId()

function picked(event: Event): void {
  if (event.target instanceof HTMLInputElement) emit('choose', event.target.value)
}
</script>

<template>
  <fieldset class="style-directions" :disabled="disabled" data-test="style-directions">
    <legend class="visually-hidden">{{ t.interactions.style.directions }}</legend>
    <label
      v-for="direction in directions"
      :key="direction.id"
      class="direction"
      :class="{ chosen: direction.id === chosenId }"
      :data-test="`style-direction-${direction.id}`"
    >
      <span class="name">
        <input type="radio" :name="group" :value="direction.id" :checked="direction.id === chosenId" @change="picked" />
        <span dir="auto">{{ direction.label }}</span>
      </span>
      <StyleSpecimen :look="direction" small />
    </label>
  </fieldset>
</template>

<style scoped>
.style-directions {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 170px), 1fr));
  gap: 10px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.direction {
  display: grid;
  gap: 8px;
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  cursor: pointer;
}
.direction:hover {
  background: var(--hover);
}
.direction.chosen {
  border-color: var(--accent);
}
.direction:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.name {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-weight: 600;
}
.style-directions:disabled .direction {
  cursor: default;
  opacity: 0.6;
}
</style>
