<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import type { ResearchNote } from '../../../../shared/contract/research-pool'
import FeedbackTransfer from './FeedbackTransfer.vue'
const props = defineProps<{ note: ResearchNote }>()
const body = useTemplateRef('body')
const excerpt = ref('')
const reviewing = ref(false)
function selectedText() {
  const selection = document.getSelection()
  if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) return ''
  const range = selection.getRangeAt(0)
  return body.value?.contains(range.commonAncestorContainer) ? range.toString() : ''
}
function update() {
  if (!reviewing.value) excerpt.value = props.note.kind === 'interview' ? selectedText() : ''
}
function preview(open: boolean) {
  reviewing.value = open
  if (!open) update()
}
useDomEvent('document', 'selectionchange', update)
</script>
<template>
  <p ref="body" data-quote-body>{{ note.text }}</p>
  <FeedbackTransfer v-if="excerpt.trim()" :text="excerpt" quote @preview="preview" />
</template>
<style scoped>
p {
  white-space: pre-wrap;
  user-select: text;
  line-height: 1.6;
  margin: 8px 0 16px;
}
</style>
