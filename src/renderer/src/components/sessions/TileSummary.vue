<script setup lang="ts">
/**
 * Die Fläche einer Kachel ohne Terminal: wo die Session läuft oder ihre letzten
 * Nachrichten (`tileSummary`); wie sie live erscheint, sagt der Hinweis über dem Raster (Q4).
 */
import type { tileSummary } from '../../sessions/session-facts'

defineProps<{ summary: ReturnType<typeof tileSummary> }>()
</script>

<template>
  <div class="summary">
    <template v-if="summary">
      <p v-if="summary.note" class="elsewhere">{{ summary.note }}</p>
      <p v-if="summary.text" class="transcript" :class="{ plain: !!summary.note }">{{ summary.text }}</p>
    </template>
  </div>
</template>

<style scoped>
.summary {
  display: grid;
  align-content: start;
  flex: 1;
  gap: 5px;
  min-height: 74px;
  padding: 9px 10px;
  background: var(--inset);
  border-radius: var(--radius-m);
}

/* Läuft die Session anderswo, ist der Verlauf der Inhalt und der Ort nur die Notiz darüber. */
.elsewhere {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.transcript {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.elsewhere + .transcript {
  color: var(--text);
  padding-top: 5px;
  border-top: 1px solid var(--line);
}
</style>
