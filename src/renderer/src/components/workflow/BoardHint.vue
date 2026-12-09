<script setup lang="ts">
/** Eine kleine Angabe mit Symbol und Zahl auf Karte und Zeile; das Wort steht im Tooltip. */
import AppIcon from '../frame/AppIcon.vue'
import type { Hint } from './board-view'

defineProps<{ hint: Hint }>()
</script>

<template>
  <span
    class="hint"
    :class="{ done: hint.done }"
    role="img"
    :aria-label="hint.label"
    :title="hint.label"
  ><AppIcon :name="hint.icon" />{{ hint.text }}</span>
</template>

<style scoped>
/* Kleine Angaben mit Symbol und Zahl, das Wort steht im Tooltip. */
.hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--hidden);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.hint .ui-icon {
  width: 12px;
  height: 12px;
}

.hint.done {
  color: var(--muted);
}
</style>
