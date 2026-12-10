<script setup lang="ts">
/**
 * Gerendertes Markdown, etwa einer Datei oder einer Nachricht. Das HTML kommt
 * maskiert aus `preview/markdown.ts`; der Inhalt ist nicht vertrauenswürdig.
 */
import { api } from '../../app/api'
import { followLinkAction } from '../../preview/link'

defineProps<{
  html: string
  /** Code-Blöcke bekommen Zeilennummern, die nicht mitkopiert werden. */
  lineNumbers?: boolean
}>()

// Ein Link darf das Fenster nie wegführen (`preview/link.ts`).
function followLink(event: MouseEvent): void {
  const action = followLinkAction((event.target as Element).closest('a'), event.type)
  if (!action.handled) return
  event.preventDefault()
  if (action.open) api.app.openExternal({ url: action.open })
}
</script>

<template>
  <article
    class="markdown-view"
    :class="{ 'line-numbers': lineNumbers }"
    @click="followLink"
    @auxclick="followLink"
    v-html="html"
  ></article>
</template>

<style scoped>
.markdown-view {
  overflow-wrap: break-word;
  line-height: 1.6;
}

.markdown-view :deep(code) {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.markdown-view :deep(a) {
  color: var(--accent);
}

/* Ohne Ziel: Diesem Link folgt die App nicht. */
.markdown-view :deep(a:not([href])) {
  text-decoration: underline dotted;
}

.markdown-view :deep(h1),
.markdown-view :deep(h2) {
  padding-bottom: 4px;
  border-bottom: 1px solid var(--line);
}

.markdown-view :deep(pre) {
  padding: 10px 12px;
  overflow: auto;
  background: var(--inset) !important;
  border-radius: var(--radius-m);
}

/* Die Nummern stehen im CSS, nicht im Text: Sie kommen nicht in die Zwischenablage. */
.line-numbers :deep(pre) {
  padding-left: 0;
}

.line-numbers :deep(pre code) {
  counter-reset: line;
}

/* Steht beim waagerechten Scrollen still; der Schatten deckt den Abstand zum Code. */
.line-numbers :deep(pre .line::before) {
  position: sticky;
  left: 0;
  display: inline-block;
  width: calc(var(--digits, 1) * 1ch);
  margin-right: 12px;
  padding: 0 8px 0 12px;
  color: var(--hidden);
  text-align: right;
  background: var(--inset);
  border-right: 1px solid var(--line);
  box-shadow: 12px 0 0 var(--inset);
  counter-increment: line;
  content: counter(line);
}

.markdown-view :deep(:not(pre) > code) {
  padding: 1px 4px;
  background: var(--hover);
  border-radius: var(--radius-s);
}

.markdown-view :deep(table) {
  width: 100%;
  border-collapse: collapse;
}

.markdown-view :deep(th),
.markdown-view :deep(td) {
  padding: 4px 10px;
  border: 1px solid var(--line);
  overflow-wrap: anywhere;
}

.markdown-view :deep(blockquote) {
  margin-left: 0;
  padding-left: 12px;
  color: var(--muted);
  border-left: 3px solid var(--line-strong);
}

/* Diagramme aus Mermaid-Blöcken; Pele färbt über diese Variablen. */
.markdown-view :deep(.diagram) {
  margin: 16px 0;
  padding: 16px;
  overflow-x: auto;
  text-align: center;
  background: var(--inset);
  border-radius: var(--radius-m);
}

.markdown-view :deep(.pele) {
  --pele-bg: var(--inset);
  --pele-fg: var(--text);
  --pele-muted: var(--muted);
  --pele-line: var(--hidden);
  --pele-surface: var(--surface);
  --pele-surface-alt: var(--hover);
  --pele-border: var(--line-strong);
  --pele-accent: var(--accent);
  --pele-font: var(--sans);
  --pele-font-mono: var(--mono);
  --pele-radius: 4px;
}

.markdown-view :deep(.diagram-error) {
  margin-top: -8px;
  color: var(--red);
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: pre-wrap;
}

/* Die Eigenschaften aus dem Kopf der Datei, nach dem Vorbild von Obsidian. */
.markdown-view :deep(.properties) {
  margin: 0 0 20px;
  padding-bottom: 12px;
  font-size: var(--text-m);
  line-height: 1.4;
  border-bottom: 1px solid var(--line);
}

.markdown-view :deep(.properties > summary) {
  display: flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  margin-bottom: 6px;
  color: var(--text);
  font-weight: 600;
  cursor: pointer;
  list-style: none;
  user-select: none;
}

.markdown-view :deep(.properties > summary::-webkit-details-marker) {
  display: none;
}

.markdown-view :deep(.properties > summary::before) {
  width: 0;
  height: 0;
  border-top: 4px solid transparent;
  border-bottom: 4px solid transparent;
  border-left: 5px solid var(--hidden);
  transition: transform 0.1s;
  content: '';
}

.markdown-view :deep(.properties[open] > summary::before) {
  transform: rotate(90deg);
}

@media (prefers-reduced-motion: reduce) {
  .markdown-view :deep(.properties > summary::before) {
    transition: none;
  }
}

.markdown-view :deep(.property-list) {
  display: grid;
  grid-template-columns: minmax(90px, max-content) minmax(0, 1fr);
}

.markdown-view :deep(.property) {
  display: contents;
}

.markdown-view :deep(.property-key),
.markdown-view :deep(.property-value) {
  min-height: 28px;
  padding: 4px 6px;
  box-sizing: border-box;
}

/* Beim Zeigen hebt sich die ganze Zeile ab, wie ein Feld. */
.markdown-view :deep(.property-key) {
  padding-right: 12px;
  border-radius: var(--radius-s) 0 0 var(--radius-s);
}

.markdown-view :deep(.property-value) {
  border-radius: 0 var(--radius-s) var(--radius-s) 0;
}

.markdown-view :deep(.property:hover > *) {
  background: var(--hover);
}

.markdown-view :deep(.property-key) {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 22ch;
  color: var(--muted);
}

.markdown-view :deep(.property-key span) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.markdown-view :deep(.property-key svg) {
  flex: none;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.8;
}

.markdown-view :deep(.property-value) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  color: var(--text);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.markdown-view :deep(.property-pill) {
  padding: 1px 8px;
  background: var(--hover);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  white-space: normal;
}

.markdown-view :deep(.property-pill.tag) {
  color: var(--blue);
  background: var(--selected);
  border-color: transparent;
}

.markdown-view :deep(.property-pill.tag::before) {
  opacity: 0.6;
  content: '#';
}

.markdown-view :deep(.property-empty) {
  color: var(--hidden);
  font-style: italic;
}

.markdown-view :deep(.property-value input[type='checkbox']) {
  margin: 0;
  accent-color: var(--accent);
}

/* Aufgaben und Wahrheitswerte sind hier nur Anzeige: nicht blass wie gesperrte Felder (styles/fields.css). */
.markdown-view :deep(input[type='checkbox']:disabled) {
  opacity: 1;
}

.markdown-view :deep(.image-note) {
  padding: 1px 6px;
  color: var(--muted);
  font-size: var(--text-s);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-s);
}
</style>
