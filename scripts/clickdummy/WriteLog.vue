<script setup lang="ts">
// Das Protokoll der Schreibzugriffe im Panel „Prototyp“ (user-interface/15), der jüngste zuerst.
import type { WriteEntry } from './write-log'

defineProps<{ log: readonly WriteEntry[] }>()

const shown = (entry: WriteEntry): string => entry.content ?? JSON.stringify(entry.payload, null, 2) ?? ''
</script>

<template>
  <section aria-labelledby="clickdummy-log">
    <h2 id="clickdummy-log">Was geschrieben würde</h2>
    <p v-if="!log.length">Noch nichts.</p>
    <ul v-else class="compact-list write-log">
      <li v-for="(entry, index) in log" :key="log.length - index">
        <code>{{ entry.channel }}</code>
        <span v-if="entry.path" class="file">{{ entry.path }}</span>
        <pre>{{ shown(entry) }}</pre>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.write-log {
  gap: 6px;
}

.write-log li {
  display: grid;
  gap: 2px;
  padding: 6px 8px;
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.write-log code,
.write-log .file {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.write-log .file {
  color: var(--muted);
}

.write-log pre {
  margin: 0;
  max-height: 12em;
  overflow: auto;
  white-space: pre-wrap;
  font: var(--text-s) / 1.45 var(--mono);
  color: var(--text);
}
</style>
