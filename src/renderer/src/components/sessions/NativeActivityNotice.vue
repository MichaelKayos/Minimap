<script setup lang="ts">
/**
 * Das Wort einer Aktivität ohne Werkzeug (`NativeActivity.vue`): Ein Lauf ohne Fehler endet still mit einem Haken, das
 * Wort bleibt für Vorleser und Suche; sonst steht das Wort selbst da. Ohne Wort nichts.
 */
import { Check } from '@lucide/vue'

defineProps<{ notice: string; quiet: boolean }>()
</script>
<template>
  <p v-if="quiet" class="done" role="status" :title="notice">
    <Check aria-hidden="true" /><span class="visually-hidden">{{ notice }}</span>
  </p>
  <p v-else-if="notice" role="status" data-find-text>{{ notice }}</p>
</template>
<style scoped>
.done {
  display: flex;
  align-self: flex-start;
  color: var(--hidden);
}
.done svg {
  width: 14px;
  height: 14px;
}
</style>
