<script setup lang="ts">
/**
 * Gerendertes Markdown, etwa einer Datei oder einer Nachricht. Das HTML kommt
 * maskiert aus `preview/markdown.ts`; der Inhalt ist nicht vertrauenswürdig.
 */
defineProps<{
  html: string
  /** Code-Blöcke bekommen Zeilennummern, die nicht mitkopiert werden. */
  lineNumbers?: boolean
}>()

// Ein Link darf das Fenster nie wegführen. Nur Adressen aus dem Netz haben ein
// Ziel; die gibt der Hauptprozess nach eigener Prüfung an den Browser.
function followLink(event: MouseEvent): void {
  const link = (event.target as Element).closest('a')
  if (!link) return
  event.preventDefault()
  const address = link.getAttribute('href')
  if (event.type === 'click' && address) window.open(address)
}
</script>

<template>
  <article
    class="markdown-view"
    :class="{ 'line-numbers': lineNumbers }"
    @click="followLink" @auxclick="followLink"
    v-html="html"
  ></article>
</template>

<style scoped>
.markdown-view {
  overflow-wrap: break-word;
  line-height: 1.6;
}

.markdown-view :deep(code) {
  font-family: Menlo, monospace;
  font-size: 12px;
}

.markdown-view :deep(a) {
  color: #4daafc;
}

/* Ohne Ziel: Diesem Link folgt die App nicht. */
.markdown-view :deep(a:not([href])) {
  text-decoration: underline dotted;
}

.markdown-view :deep(h1),
.markdown-view :deep(h2) {
  padding-bottom: 4px;
  border-bottom: 1px solid #3c3c3c;
}

.markdown-view :deep(pre) {
  padding: 10px 12px;
  overflow: auto;
  background: #181818 !important;
  border-radius: 6px;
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
  color: #6e7681;
  text-align: right;
  background: #181818;
  border-right: 1px solid #333;
  box-shadow: 12px 0 0 #181818;
  counter-increment: line;
  content: counter(line);
}

.markdown-view :deep(:not(pre) > code) {
  padding: 1px 4px;
  background: #2d2d2d;
  border-radius: 4px;
}

.markdown-view :deep(table) {
  width: 100%;
  border-collapse: collapse;
}

.markdown-view :deep(th),
.markdown-view :deep(td) {
  padding: 4px 10px;
  border: 1px solid #3c3c3c;
  overflow-wrap: anywhere;
}

.markdown-view :deep(blockquote) {
  margin-left: 0;
  padding-left: 12px;
  color: #9d9d9d;
  border-left: 3px solid #4b4b4b;
}

.markdown-view :deep(.image-note) {
  padding: 1px 6px;
  color: #9d9d9d;
  font-size: 12px;
  border: 1px dashed #5a5a5a;
  border-radius: 4px;
}
</style>
