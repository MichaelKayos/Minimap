<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useDocumentSelection, type SelectionDocument } from '../../composables/use-document-selection'
import type { DocumentSelection } from '../../preview/document-selection'
import { commandKeys } from '../../../../shared/commands'
import { ariaKeys, keyLabel } from '../../../../shared/command-keys'

const props = defineProps<{ doc: SelectionDocument }>()
const emit = defineEmits<{ source: [selection: DocumentSelection] }>()
const messages = useMessages()
const labels = computed(() => messages.value.selectionActions)
const keys = commandKeys(api.host.id, 'document-selection')
const toolbar = useTemplateRef<HTMLElement>('toolbar')
const { selected, position, close } = useDocumentSelection(props.doc, toolbar)
const status = ref<'copied' | 'failed'>()
watch(selected, () => {
  status.value = undefined
})
async function copy(kind: 'quote' | 'markdown') {
  const selection = selected.value
  if (!selection) return
  const result = await api.clipboard.writeText(selection[kind]).catch(() => undefined)
  if (selected.value === selection) status.value = result?.ok ? 'copied' : 'failed'
}
function source() {
  if (selected.value) emit('source', selected.value)
  close()
}
function move(step: number) {
  const buttons = Array.from(toolbar.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])
  const index = buttons.findIndex((button) => button === document.activeElement)
  buttons[(index + step + buttons.length) % buttons.length]?.focus({ preventScroll: true })
}
</script>
<template>
  <Teleport v-if="selected" to="body">
    <div
      ref="toolbar"
      role="toolbar"
      class="selection-actions"
      :aria-label="labels.title"
      :title="labels.title + ' (' + keyLabel(keys) + ')'"
      :aria-keyshortcuts="ariaKeys(keys)"
      :style="position"
      @mousedown.prevent
      @keydown.left.prevent="move(-1)"
      @keydown.right.prevent="move(1)"
    >
      <slot name="review" :selection="selected" :close="close" />
      <button type="button" class="button" @click="copy('quote')">{{ labels.plain }}</button>
      <button type="button" class="button" @click="copy('markdown')">{{ labels.markdown }}</button>
      <button type="button" class="button" @click="source">{{ labels.source }}</button>
      <span v-if="status" role="status">{{ labels[status] }}</span>
    </div>
  </Teleport>
</template>
<style scoped>
.selection-actions {
  position: fixed;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px;
  max-width: calc(100vw - 16px);
  flex-wrap: wrap;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  font: var(--text-s)/1.4 var(--sans);
  color: var(--text);
}
.selection-actions button {
  white-space: nowrap;
  min-height: 28px;
  padding: 4px 7px;
  font: inherit;
}
.selection-actions [role='status'] {
  position: absolute;
  top: 100%;
  left: 0;
  padding: 4px 8px;
  background: var(--surface);
}
</style>
