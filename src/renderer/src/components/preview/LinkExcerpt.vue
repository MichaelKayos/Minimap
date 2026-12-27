<script setup lang="ts">
import type { Preview } from '../../composables/use-link-preview'
import { useMessages } from '../../composables/use-i18n'
defineProps<{ shown: Preview; label: string }>()
const messages = useMessages()
</script>
<template>
  <div class="link-excerpt" role="tooltip">
    <bdi>{{ label }}</bdi>
    <pre v-if="shown.kind === 'text'">{{ shown.text }}</pre>
    <div v-else-if="shown.kind === 'folder'">{{ shown.names.join(' · ') || messages.documentLinks.empty }}</div>
    <img v-else-if="shown.kind === 'image'" :src="shown.url" :alt="label" />
    <span v-else-if="shown.kind === 'missing'">{{ messages.files.markdown.missingTarget }}</span>
  </div>
</template>
<style scoped>
.link-excerpt {
  position: fixed;
  z-index: 20;
  pointer-events: none;
  padding: 10px 14px;
  max-width: min(360px, calc(100vw - 16px));
  max-height: 42vh;
  overflow: hidden;
  overflow-wrap: anywhere;
  white-space: normal;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  color: var(--text);
  background: var(--surface);
  font: var(--text-m)/1.5 var(--sans);
}
.link-excerpt bdi {
  display: block;
  color: var(--muted);
  font-size: var(--text-s);
}
.link-excerpt pre {
  margin: 6px 0 0;
  font: var(--text-s)/1.5 var(--mono);
  white-space: pre-wrap;
}
.link-excerpt img {
  max-width: 100%;
  max-height: 30vh;
}
</style>
