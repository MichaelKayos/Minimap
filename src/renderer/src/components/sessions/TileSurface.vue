<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'

/**
 * Über der Terminal-Fläche einer Kachel, bis das Bild steht: der laufende
 * Schritt oder der Fehler mit „Erneut versuchen“ (T1).
 */
defineProps<{
  text: string
  /** Der Fehler, als Meldung; sonst ein Schritt, als Status. */
  retry: boolean
  reconnect?: boolean
}>()
defineEmits<{ retry: [] }>()
const t = useMessages()
</script>

<template>
  <div class="surface" :class="{ failed: retry }" :role="retry && !reconnect ? 'alert' : 'status'">
    <p class="step">{{ text }}</p>
    <button v-if="retry" type="button" class="button" @click.stop="$emit('retry')">
      {{ reconnect ? t.environment.terminal.reconnect : t.start.steps.retry }}
    </button>
  </div>
</template>

<style scoped>
/* Über der Terminal-Fläche, bis das Bild steht: Schritt oder Fehler, mittig (T1). */
.surface {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  padding: 8px;
  text-align: center;
  background: var(--base);
}

.surface .step {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.surface.failed .step {
  color: var(--text);
}

.surface .button {
  min-height: 26px;
  padding: 3px 10px;
  font-size: var(--text-s);
}
</style>
