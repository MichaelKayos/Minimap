<script setup lang="ts">
/** Schwebt über dem Verlauf, solange man weiter oben liest, und führt zu dem, was unten steht. */
import AppIcon from '../../../components/ui/AppIcon.vue'

defineProps<{
  /** Unten wartet eine Anfrage. */
  waits: boolean
  word: string
}>()
</script>

<template>
  <button type="button" class="button to-end" :class="{ waits }"><AppIcon name="down" />{{ word }}</button>
</template>

<style scoped>
.to-end {
  position: absolute;
  right: 16px;
  bottom: 12px;
}

.to-end.waits {
  color: var(--amber);
  background: var(--amber-bg);
  border-color: var(--amber-line);
}
</style>
