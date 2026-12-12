<script setup lang="ts">
import { m } from '../../composables/use-i18n'

/** Kurz sichtbar, wenn Strg+V nichts fand, was ins Terminal passt (T14). */
</script>

<template>
  <p class="paste-notice" role="status">{{ m().environment.terminal.nothingToPaste }}</p>
</template>

<style scoped>
/* Oben, damit er die Eingabezeile unten nicht verdeckt. */
.paste-notice {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 1;
  max-width: calc(100% - 24px);
  margin: 0;
  padding: 6px 10px;
  font-size: var(--text-m);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  pointer-events: none;
}
</style>
