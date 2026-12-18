<script setup lang="ts">
/**
 * Der Inhalt eines Textknotens: das Textfeld beim Bearbeiten, sonst das HTML aus dem
 * Arbeits-Thread (`MarkdownView`) oder der reine Text. Die Wurzel ist `.body` des Knotens.
 */
import { computed, nextTick, ref, watch } from 'vue'
import type { CanvasNode } from '../../../../shared/canvas/model'
import { useCanvasContext } from '../../composables/use-canvas-context'
import { useMessages } from '../../composables/use-i18n'
import MarkdownView from '../preview/MarkdownView.vue'

const props = defineProps<{
  node: CanvasNode
  /** Der Knoten ist vermessen und damit sichtbar. */
  measured: boolean
}>()

const context = useCanvasContext()
const t = useMessages()
const canEdit = computed(() => context.editable())

const textHtml = computed(() => context.html(`n:${props.node.id}`))
const editing = computed(() => context.edit.editing.value === props.node.id)
/**
 * Vue Flow zeigt einen Knoten erst, wenn er vermessen ist (`visibility: hidden` bis dahin), und Verstecktes
 * nimmt keinen Fokus. Ein eben angelegter Knoten bekommt das Textfeld darum erst danach in die Hand.
 */
const field = ref<HTMLTextAreaElement>()
watch(
  () => editing.value && props.measured,
  async (open) => {
    if (!open) return
    await nextTick()
    field.value?.focus()
    field.value?.setSelectionRange(field.value.value.length, field.value.value.length)
  },
  { immediate: true, flush: 'post' }
)
</script>

<template>
  <div class="body text">
    <textarea
      v-if="editing"
      ref="field"
      v-model="context.edit.draft.value"
      class="text-field nodrag nopan nowheel"
      :class="{ halted: !canEdit }"
      :readonly="!canEdit"
      :aria-label="t.files.canvas.edit.textField"
      spellcheck="false"
      @input="context.edit.typed()"
      @blur="context.edit.end()"
      @keydown.esc.prevent="context.edit.end()"
    ></textarea>
    <MarkdownView v-else-if="textHtml !== undefined" :html="textHtml" :context="{ profile: 'canvas' }" />
    <p v-else class="plain">{{ node.text }}</p>
  </div>
</template>

<style scoped>
.plain {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.text-field.halted {
  color: var(--muted);
  cursor: not-allowed;
}

.text-field {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 2.4em;
  box-sizing: border-box;
  padding: 0;
  color: inherit;
  font: inherit;
  text-align: inherit;
  background: transparent;
  border: 0;
  outline: 0;
  resize: none;
}
</style>
