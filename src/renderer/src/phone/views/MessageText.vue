<script setup lang="ts">
/**
 * Markdown einer Nachricht auf dem Handy, ohne den Arbeits-Thread der App. HTML darin ist Text, Verweise und Bilder
 * bleiben inaktiv (`inertHtml`), nichts lädt aus dem Internet nach.
 */
import { computed } from 'vue'
import { currentLanguage } from '../../composables/use-i18n'
import { renderMessageMarkdown } from '../../preview/markdown-message'
import { inertHtml } from '../../sessions/native-block-view'

const props = defineProps<{ text: string }>()
const html = computed(() => inertHtml(renderMessageMarkdown(props.text, currentLanguage())))
</script>

<template>
  <div class="text" v-html="html"></div>
</template>

<style scoped>
.text {
  min-width: 0;
  font-size: var(--text-reader);
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.text :deep(> :first-child) {
  margin-top: 0;
}

.text :deep(> :last-child) {
  margin-bottom: 0;
}

.text :deep(:is(h1, h2, h3, h4)) {
  margin: 18px 0 6px;
  font-size: var(--text-l);
  line-height: 1.35;
}

.text :deep(:is(ul, ol)) {
  padding-left: 22px;
}

.text :deep(code) {
  font-family: var(--mono);
  font-size: var(--text-m);
}

.text :deep(:not(pre) > code) {
  padding: 1px 4px;
  background: var(--hover);
  border-radius: var(--radius-s);
}

.text :deep(pre) {
  padding: 10px 12px;
  overflow-x: auto;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow-wrap: normal;
}

/* Eine breite Tabelle rollt für sich, nicht der ganze Verlauf. */
.text :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
  overflow-wrap: normal;
}

.text :deep(:is(th, td)) {
  padding: 4px 10px;
  border: 1px solid var(--line);
}

.text :deep(blockquote) {
  margin-left: 0;
  padding-left: 12px;
  color: var(--muted);
  border-left: 3px solid var(--line-strong);
}

.text :deep(a) {
  color: var(--accent);
}

.text :deep(.image-note) {
  color: var(--muted);
}
</style>
