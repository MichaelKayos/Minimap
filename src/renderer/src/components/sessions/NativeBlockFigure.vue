<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import MarkdownView from '../preview/MarkdownView.vue'

/** Eine gezeichnete Formel oder ein Diagramm mit Textalternative; ohne Darstellung der Quelltext. */
defineProps<{ alt: string; source: string; html: string | null | undefined }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.blocks)
</script>
<template>
  <figure v-if="html">
    <MarkdownView :html="html" :context="{ profile: 'chat' }" />
    <figcaption class="visually-hidden">{{ alt }}</figcaption>
  </figure>
  <template v-else>
    <span v-if="html === null" class="source">{{ t.source }}</span>
    <pre data-find-text>{{ source }}</pre>
  </template>
</template>
<style scoped>
figure {
  margin: 0;
}
.source {
  color: var(--muted);
  font-size: var(--text-s);
}
pre {
  margin: 0;
  overflow-x: auto;
  font-family: var(--mono);
}
</style>
