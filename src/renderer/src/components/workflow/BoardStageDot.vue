<script setup lang="ts">
/** Der Punkt im Stufen-Ton einer Spalte: im Spaltenkopf und in der Liste. */
import type { ColumnColor } from '../../../../shared/workflow/model'

defineProps<{ color: ColumnColor }>()
</script>

<template>
  <span class="dot" :class="`stage-${color}`" aria-hidden="true"></span>
</template>

<style scoped>
.dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-round);
  background: var(--stage-color, var(--muted));
  flex-shrink: 0;
}

@media (forced-colors: active) {
  .dot {
    border: 1px solid CanvasText;
  }
}
</style>
