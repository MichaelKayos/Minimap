<script setup lang="ts">
/** Die Farbfelder der Stil-Leiste: keine Farbe und die sechs Presets. Sie melden nur die Wahl. */
import { computed } from 'vue'
import { presetColor } from '../../canvas/colors'
import { COLOR_PRESETS } from '../../canvas/style-bar'
import { useMessages } from '../../composables/use-i18n'

/** `''` heißt keine Farbe, `undefined` verschiedene. */
defineProps<{ value: string | undefined }>()
const emit = defineEmits<{ pick: [color: string | undefined] }>()

const t = useMessages()
const texts = computed(() => t.value.files.canvas.edit)
const PRESETS = COLOR_PRESETS
</script>

<template>
  <div class="colors" role="group" :aria-label="texts.color">
    <button
      type="button"
      class="swatch none"
      :aria-pressed="value === ''"
      :title="texts.noColor"
      :aria-label="texts.noColor"
      @click="emit('pick', undefined)"
    ></button>
    <button
      v-for="(preset, index) in PRESETS"
      :key="preset"
      type="button"
      class="swatch"
      :style="{ background: presetColor(preset, 'dark') }"
      :aria-pressed="value === preset"
      :title="texts.colors[index]"
      :aria-label="texts.colors[index]"
      @click="emit('pick', preset)"
    ></button>
  </div>
</template>

<style scoped>
.colors {
  display: flex;
  gap: 4px;
}

.swatch {
  width: 18px;
  height: 18px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
}

.swatch.none {
  background: linear-gradient(135deg, var(--surface) 45%, var(--muted) 45% 55%, var(--surface) 55%);
  border-color: var(--line-strong);
}

.swatch[aria-pressed='true'] {
  border-color: var(--text);
}
</style>
