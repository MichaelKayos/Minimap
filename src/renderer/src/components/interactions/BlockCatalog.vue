<script setup lang="ts">
/**
 * Die Bausteine unter „Komponenten“ (agent-driven-interactions/23; Q70, Q79): jede Interaktionsmöglichkeit für
 * Agenten mit ihrem Namen und dem Beispiel aus get_docs, aufklappbar: der Aufruf von create_interaction und die
 * Antwort, die der Agent bekäme; darunter die eigenen Komponenten der Agenten (Ticket 60). Die Ansicht sendet nichts.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { blockRows } from '../../interactions/block-rows'
import ComponentShelf from './ComponentShelf.vue'

const t = useMessages()
const words = computed(() => t.value.interactions.library)
const rows = computed(() => blockRows(t.value.interactions))
</script>

<template>
  <section class="block-catalog" aria-labelledby="decision-blocks" data-test="blocks">
    <h3 id="decision-blocks">{{ words.blocks }}</h3>
    <ul>
      <li v-for="row in rows" :key="row.type" :data-block="row.type">
        <details>
          <summary><span class="name">{{ row.name }}</span> <code>{{ row.type }}</code></summary>
          <h4>{{ words.example }}</h4>
          <pre data-test="block-call">{{ row.call }}</pre>
          <template v-if="row.answer">
            <h4>{{ words.exampleAnswer }}</h4>
            <pre data-test="block-answer">{{ row.answer }}</pre>
          </template>
        </details>
      </li>
    </ul>
    <!-- Ticket 60: die Definitionen der Agenten dieser Umgebung, Herkunft „Eigene“ (Q95). -->
    <ComponentShelf />
  </section>
</template>

<style scoped>
.block-catalog {
  display: grid;
  gap: 6px;
}

h3,
h4 {
  margin: 0;
}

h3 {
  font-size: var(--text-m);
}

/* Ticket 60: Die eigenen Komponenten (ComponentShelf) teilen Listen, Überschriften, Code und Beispiele des Katalogs. */
h4,
.block-catalog :deep(h5) {
  margin-top: 6px;
  font-size: var(--text-s);
  color: var(--muted);
}

.block-catalog :deep(ul) {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  padding: 6px 0;
  border-bottom: 1px solid var(--border);
}

.block-catalog :deep(summary) {
  cursor: pointer;
}

.block-catalog :deep(code) {
  color: var(--muted);
  font-size: var(--text-s);
}

.block-catalog :deep(pre) {
  max-height: 320px;
  margin: 4px 0 0;
  overflow: auto;
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
