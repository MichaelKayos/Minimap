<script setup lang="ts">
import { computed } from 'vue'
import type { NativeBlock } from '../../../../shared/sessions/native-blocks'
import { useMessages } from '../../composables/use-i18n'
import { languageName } from '../../preview/language'
import { reviewFor, type ReviewTarget } from '../../sessions/native-review-targets'
import MarkdownView from '../preview/MarkdownView.vue'

const props = defineProps<{
  block: Extract<NativeBlock, { type: 'code' }>
  html: string | null | undefined
  targets?: readonly ReviewTarget[] | undefined
}>()
const emit = defineEmits<{ review: [sequence: number, trigger: HTMLElement, line?: number] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeExecution)
// Der Pfad bleibt Beschriftung: Er springt nur in das Review einer schon geänderten Datei dieser Session.
const review = computed(() => reviewFor(props.block.path, props.targets ?? []))
function open(event: MouseEvent) {
  if (review.value !== undefined && event.currentTarget instanceof HTMLElement)
    emit('review', review.value, event.currentTarget, props.block.line)
}
</script>
<template>
  <header v-if="block.language || block.path">
    <span v-if="block.language" class="language">{{ languageName(block.language) }}</span>
    <bdi v-if="block.path" class="path">{{ block.path }}</bdi>
    <span v-if="block.line">{{ t.line(block.line) }}</span>
    <button v-if="review !== undefined" class="button quiet small" type="button" @click="open">
      {{ block.line ? t.reviewLine(block.line) : messages.nativeChat.review.title }}
    </button>
  </header>
  <MarkdownView v-if="html" data-find-text :html="html" :context="{ profile: 'chat' }" />
  <pre v-else data-find-text><code>{{ block.code }}</code></pre>
</template>
<style scoped>
header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  font-size: var(--text-s);
}
.path {
  font-family: var(--mono);
  overflow-wrap: anywhere;
}
pre {
  margin: 0;
  overflow-x: auto;
  font-family: var(--mono);
}
</style>
