<script setup lang="ts">
/**
 * Position und Größe eines Elements im Inspektor (whiteboard-canvas/07): vier Zahlenfelder, übernommen
 * mit Enter oder „Übernehmen“ als ein Schritt. Ändert sich das Element, zeigen die Felder seinen Stand.
 */
import { computed, reactive, ref, watch } from 'vue'
import type { Box } from '../../../../shared/canvas/geometry'
import { MIN_NODE_SIZE, readGeometry } from '../../canvas/inspector'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ box: Box; disabled: boolean }>()
const emit = defineEmits<{ change: [box: Box] }>()

const t = useMessages()
const texts = computed(() => t.value.whiteboardEditor.inspector)
const keys = ['x', 'y', 'width', 'height'] as const
const fields = reactive({ x: '', y: '', width: '', height: '' })
const touched = ref(false)

function reset(): void {
  for (const key of keys) fields[key] = String(Math.round(props.box[key]))
  touched.value = false
}
// Nur ein neuer Wert setzt die Felder zurück, nicht jede andere Änderung am Dokument (etwa eine Farbe).
watch(() => keys.map((key) => props.box[key]).join(','), reset, { immediate: true })

const min = (key: (typeof keys)[number]): number | undefined =>
  key === 'width' || key === 'height' ? MIN_NODE_SIZE[key] : undefined

function submit(): void {
  // `type="number"` macht aus dem Feld eine Zahl, aus einem leeren eine Zeichenkette.
  const [x, y, width, height] = keys.map((key) => String(fields[key]))
  emit('change', readGeometry({ x: x!, y: y!, width: width!, height: height! }, props.box))
  touched.value = false
}

/** Esc nimmt erst die Eingabe zurück; ohne Eingabe schließt es den Inspektor. */
function onEscape(event: KeyboardEvent): void {
  if (!touched.value) return
  event.stopPropagation()
  reset()
}
</script>

<template>
  <form class="geometry" @submit.prevent="submit" @input="touched = true" @keydown.esc="onEscape">
    <label v-for="key in keys" :key="key">
      <span>{{ texts[key] }}</span>
      <input
        v-model="fields[key]"
        type="number"
        step="1"
        :name="key"
        :min="min(key)"
        :disabled="disabled"
        :aria-label="texts[key]"
      />
    </label>
    <button v-if="touched && !disabled" type="submit" class="button">{{ texts.apply }}</button>
  </form>
</template>

<style scoped>
.geometry {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.geometry label {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin: 0;
  padding: 0 3px 0 9px;
  color: var(--muted);
  font-size: var(--text-s);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.geometry label:focus-within {
  border-color: var(--accent);
}

.geometry input {
  flex: 1;
  width: 0;
  min-width: 0;
  height: 30px;
  padding: 0;
  color: var(--text);
  font: inherit;
  font-variant-numeric: tabular-nums;
  text-align: right;
  background: none;
  border: 0;
  outline: 0;
}

.geometry .button {
  grid-column: span 2;
}
</style>
