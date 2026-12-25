<script setup lang="ts">
import { useStartMessages } from '../../composables/use-start-i18n'
import type { ReadableError } from '../../errors/readable-error'

/** Der ganze Fehlertext hinter „Details“, nur wenn der Satz davor nicht alles sagt (U3). */
defineProps<{ error: ReadableError | undefined }>()
const t = useStartMessages()
</script>

<template>
  <details v-if="error?.details" class="error-details">
    <summary>{{ t.failures.common.details }}</summary>
    <pre>{{ error.details }}</pre>
  </details>
</template>

<style scoped>
.error-details {
  margin-top: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}

summary {
  cursor: pointer;
}

pre {
  max-height: 180px;
  margin: 6px 0 0;
  padding: 8px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
</style>
