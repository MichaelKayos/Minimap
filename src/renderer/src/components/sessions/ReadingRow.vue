<script setup lang="ts">
/**
 * Eine Zeile der Leseansicht: eine Nachricht mit Autor links, als HTML, sobald es
 * gerendert ist, sonst als Klartext; oder eine Reihe Werkzeug-Aufrufe in einer Zeile.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { toolSummary, type ReadingRow } from '../../sessions/reading'
import MarkdownView from '../preview/MarkdownView.vue'

const props = defineProps<{
  row: ReadingRow
  assistant?: string
  /** Das HTML je Text einer Nachricht; fehlt es, steht sie als Klartext da. */
  rendered: ReadonlyMap<string, string | null>
}>()

const t = useMessages()
const html = computed(() => (props.row.kind === 'message' ? props.rendered.get(props.row.entry.text) : undefined))
const author = computed(() =>
  props.row.kind === 'message' && props.row.entry.role === 'user'
    ? t.value.files.reading.you
    : (props.assistant ?? t.value.files.reading.claude)
)
const toolTitle = computed(() =>
  props.row.kind === 'tools' ? props.row.tools.map(({ name, count }) => `${name} ×${count}`).join('\n') : undefined
)
</script>

<template>
  <div v-if="row.kind === 'message'" class="message" :class="[row.entry.role, { plain: !html }]">
    <span class="author">{{ author }}</span>
    <MarkdownView v-if="html" class="message-body" :html="html" :context="{ profile: 'chat' }" />
    <p v-else class="message-body plain">{{ row.entry.text }}</p>
  </div>
  <p v-else class="tool" :title="toolTitle">
    <span class="tool-count">{{ t.files.reading.tools(row.count) }}</span>{{ ' ' }}
    <span class="tool-names">{{ toolSummary(row.tools) }}</span>{{ ' ' }}
    <span v-if="row.subagents" class="tool-sub">{{ t.files.reading.toolsSubagents(row.subagents) }}</span>
  </p>
</template>

<style scoped>
.message,
.tool {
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

.message.user .message-body {
  justify-self: start;
  max-width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  background: var(--surface);
  color: var(--text);
}

.message-body.plain {
  margin: 0;
  white-space: pre-wrap;
}

.message-body :deep(> :first-child) {
  margin-top: 0;
}

.message-body :deep(> :last-child) {
  margin-bottom: 0;
}

/* Fließtext bleibt lesbar lang; Tabellen, Code und Bilder dürfen die Breite nehmen. */
.message-body :deep(> p),
.message-body :deep(> ul),
.message-body :deep(> ol),
.message-body :deep(> blockquote),
.message-body :deep(> h1),
.message-body :deep(> h2),
.message-body :deep(> h3),
.message-body :deep(> h4),
.message-body.plain {
  max-width: 92ch;
  text-wrap: pretty;
}

.message-body :deep(a) {
  color: var(--accent);
}

.message-body :deep(pre) {
  border: 1px solid var(--line);
}

/* Eingeklappt: eine Zeile für alle Aufrufe zwischen zwei Nachrichten, eingerückt wie der Text. */
.tool {
  display: flex;
  gap: 8px;
  max-width: 100%;
  padding: 4px 0 4px var(--reading-gutter);
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.tool-count {
  flex: none;
  font-weight: 600;
}

.tool-names {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tool-sub {
  flex: none;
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

  .tool {
    padding-left: 0;
  }
}
</style>
