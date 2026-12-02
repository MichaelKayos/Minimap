<script setup lang="ts">
/**
 * Gerendertes Markdown, etwa einer Datei oder einer Nachricht. Das HTML kommt
 * maskiert aus `preview/markdown.ts`; der Inhalt ist nicht vertrauenswürdig.
 */
defineProps<{ html: string }>()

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
  <article class="markdown-view" @click="followLink" @auxclick="followLink" v-html="html"></article>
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

.markdown-view :deep(:not(pre) > code) {
  padding: 1px 4px;
  background: #2d2d2d;
  border-radius: 4px;
}

.markdown-view :deep(table) {
  display: block;
  overflow: auto;
  border-collapse: collapse;
}

.markdown-view :deep(th),
.markdown-view :deep(td) {
  padding: 4px 10px;
  border: 1px solid #3c3c3c;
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
