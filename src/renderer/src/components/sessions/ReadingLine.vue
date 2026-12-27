<script setup lang="ts">
/**
 * Der Aufbau einer Zeile der Leseansicht: eine Nachricht mit Autor links oder eine Reihe Werkzeug-Aufrufe. Wie der Text
 * dargestellt wird, gibt der Slot vor; die App und die Handyseite (remote-control/09) haben je ihren Weg.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ReadingRow } from '../../sessions/reading'
import ReadingTools from './ReadingTools.vue'

const props = defineProps<{ row: ReadingRow; assistant?: string | undefined }>()
/** Die dargestellte Nachricht, ein Element `.message-body`. Ohne Inhalt steht der Klartext da. */
defineSlots<{ default?(props: { text: string }): unknown }>()

const t = useMessages()
const author = computed(() =>
  props.row.kind === 'message' && props.row.entry.role === 'user'
    ? t.value.files.reading.you
    : (props.assistant ?? t.value.files.reading.claude)
)
</script>

<template>
  <div v-if="row.kind === 'message'" class="message" :class="row.entry.role">
    <span class="author">{{ author }}</span>
    <slot :text="row.entry.text"><p class="message-body plain">{{ row.entry.text }}</p></slot>
  </div>
  <ReadingTools v-else :row="row" />
</template>

<style scoped>
/*
 * `.message-body` kommt aus dem Slot und trägt die Scope-ID dieser Komponente nicht. Regeln dafür gehen darum von
 * `.message` aus, mit `:deep` (remote-control/04).
 */
.message {
  flex: none;
  margin: 0;
  overflow-wrap: anywhere;
}

/* Wer spricht, steht in einer schmalen Spalte links; der Text beginnt an einer Kante. */
.message {
  display: grid;
  grid-template-columns: var(--reading-gutter) minmax(0, 1fr);
  align-items: start;
  padding: 10px 0;
}

.author {
  /* Auf Höhe der ersten Textzeile, auch wenn die Nachricht mit einer Tabelle beginnt. */
  padding-top: 3px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 650;
}

/* Deine Prompts sind die Wegmarken: eine Runde beginnt mit Abstand, Linie und eigener Fläche. Keine Sprechblase. */
.message.user {
  margin-top: 14px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}

.message.user:first-child {
  margin-top: 0;
  padding-top: 10px;
  border-top: 0;
}

.message.user .author {
  padding-top: 12px;
  color: var(--text);
}

.message.user > :deep(.message-body) {
  justify-self: start;
  max-width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  background: var(--surface);
  color: var(--text);
}

.message > .message-body.plain {
  margin: 0;
  white-space: pre-wrap;
}

.message > :deep(.message-body > :first-child) {
  margin-top: 0;
}

.message > :deep(.message-body > :last-child) {
  margin-bottom: 0;
}

/* Fließtext bleibt lesbar lang; Tabellen, Code und Bilder dürfen die Breite nehmen. */
.message > :deep(.message-body > p),
.message > :deep(.message-body > ul),
.message > :deep(.message-body > ol),
.message > :deep(.message-body > blockquote),
.message > :deep(.message-body > h1),
.message > :deep(.message-body > h2),
.message > :deep(.message-body > h3),
.message > :deep(.message-body > h4),
.message > .message-body.plain {
  max-width: 92ch;
  text-wrap: pretty;
}

.message > :deep(.message-body a) {
  color: var(--accent);
}

.message > :deep(.message-body pre) {
  border: 1px solid var(--line);
}

/* Schmal, etwa in einer geteilten Hälfte: der Name über dem Text statt daneben. */
@container (max-width: 560px) {
  .message {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }

  .author,
  .message.user .author {
    padding-top: 0;
  }
}
</style>
