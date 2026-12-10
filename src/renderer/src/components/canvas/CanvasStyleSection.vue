<script setup lang="ts">
/**
 * Ein Teil der Stil-Leiste, für Knoten oder für Kanten: Farbe, Auswahlfelder und ein Textfeld für den
 * Namen. Mehrere Wurzeln, damit alles wie bisher direkt in der Leiste liegt. Er meldet nur.
 */
import { labelValue } from '../../canvas/style-bar'
import type { StyleChange, StyleChoice } from '../../canvas/style-choices'
import CanvasColorSwatches from './CanvasColorSwatches.vue'

defineProps<{
  /** `''` heißt keine Farbe, `undefined` verschiedene. */
  color: string | undefined
  fields: StyleChoice[]
  /** Das Textfeld; ohne Angabe fehlt es. */
  text?: { label: string; value: string } | undefined
}>()
const emit = defineEmits<{
  color: [color: string | undefined]
  change: [change: StyleChange]
  text: [value: string | undefined]
}>()

function pick(event: Event): string {
  return (event.target as HTMLSelectElement).value
}

/** Übernimmt eine Beschriftung beim Verlassen oder mit Enter, nicht bei jedem Zeichen. */
function typed(event: Event): string | undefined {
  return labelValue((event.target as HTMLInputElement).value)
}

function leave(event: KeyboardEvent): void {
  ;(event.target as HTMLElement).blur()
}
</script>

<template>
  <CanvasColorSwatches :value="color" @pick="emit('color', $event)" />
  <label v-for="field in fields" :key="field.id" class="field">
    <span>{{ field.label }}</span>
    <select :value="field.value ?? ''" @change="emit('change', field.change(pick($event)))">
      <option v-if="field.value === undefined" value="" disabled hidden></option>
      <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
  </label>
  <label v-if="text" class="field">
    <span>{{ text.label }}</span>
    <input
      type="text"
      :value="text.value"
      @change="emit('text', typed($event))"
      @keydown.enter.prevent="leave"
      @keydown.esc.prevent="leave"
    />
  </label>
</template>

<style scoped>
.field {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--muted);
}

.field select,
.field input {
  min-height: 26px;
  box-sizing: border-box;
  padding: 2px 6px;
  color: var(--text);
  font: inherit;
  /* Nur die Farbe: Den Pfeil der Auswahl zeichnet styles/fields.css ins Bild. */
  background-color: var(--base);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.field select {
  padding-right: 24px;
  background-position:
    right 13px center,
    right 7px center;
}

.field input {
  width: 150px;
}
</style>
