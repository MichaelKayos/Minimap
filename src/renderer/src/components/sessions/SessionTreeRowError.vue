<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'

/**
 * Unter der Zeile einer Session, die sich nicht öffnen ließ. Nur für die Maus:
 * Vorleser hören den Grund über `aria-describedby`, Enter auf der Zeile versucht es erneut.
 */
const emit = defineEmits<{ retry: [] }>()
const t = useMessages()
</script>

<template>
  <li role="none" aria-hidden="true" class="row-error">
    <span>{{ t.sidebar.cannotOpen }}</span>
    <button type="button" class="button quiet" tabindex="-1" @click="emit('retry')">
      {{ t.sidebar.retry }}
    </button>
  </li>
</template>

<style scoped>
.row-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 2px 0 4px;
  padding: 4px 8px;
  color: var(--red);
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-s);
  font-size: var(--text-s);
}

.row-error span {
  flex: 1;
  min-width: 0;
}

.row-error .button {
  flex: none;
  min-height: 26px;
  padding: 2px 8px;
  color: var(--text);
  font-size: var(--text-s);
}
</style>
