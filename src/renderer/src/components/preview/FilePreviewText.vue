<script setup lang="ts">
import { ref, computed, defineAsyncComponent, useTemplateRef, watch } from 'vue'
import { connectMarkdownScroll } from '../../preview/markdown-scroll'
import { useMessages } from '../../composables/use-i18n'
import type { MarkdownBlock } from '../../preview/markdown-blocks'
import type { TaskChange } from '../../preview/document-tasks'
import type { LineTarget } from '../../preview/line-target'
import type { MarkdownContext } from '../../preview/markdown-profile'
import FilePreviewCode from './FilePreviewCode.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import MarkdownSplit from './MarkdownSplit.vue'
import MarkdownView from './MarkdownView.vue'

const MarkdownEditor = defineAsyncComponent(() => import('./MarkdownEditor.vue'))
const props = defineProps<{
  context: MarkdownContext
  editable: boolean
  text: string | undefined
  html: string | undefined
  pending: boolean
  markdownSource: boolean
  asMarkdown: boolean
  blocks?: MarkdownBlock[] | undefined
}>()
const emit = defineEmits<{ input: [text: string] }>()
const t = useMessages()
const code = useTemplateRef('code')
const editor = useTemplateRef('editor')
let pendingJump: LineTarget | undefined
watch(editor, (ready) => {
  if (ready && pendingJump) ready.place(pendingJump)
  pendingJump = undefined
})
watch(
  () => props.markdownSource,
  (active) => {
    if (!active) pendingJump = undefined
  }
)
function place(target: LineTarget) {
  if (!props.markdownSource) return code.value?.place(target)
  if (editor.value) editor.value.place(target)
  else pendingJump = target
  return undefined
}
/**
 * Das Textfeld des Editors, damit die Vorschau beim Nachladen die Schreibmarke halten kann, und der
 * Sprung zur Zeile (terminal/60): ohne Editor `undefined`.
 */
const layout = useTemplateRef('layout')
const coupled = ref(true)
let sync: ReturnType<typeof connectMarkdownScroll> | undefined
watch(
  [editor, () => layout.value?.reader, coupled, () => props.html !== undefined],
  ([instance, reader, enabled, ready], _previous, cleanup) => {
    const source = instance?.scrollSource()
    if (!enabled || !reader || !source || !ready) return
    sync = connectMarkdownScroll(source, reader, () => props.blocks ?? [])
    cleanup(() => {
      sync?.dispose()
      sync = undefined
    })
  },
  { flush: 'post' }
)
watch(
  () => props.blocks,
  () => sync?.refresh(),
  { flush: 'post' }
)
function cursorMoved(line: number) {
  sync?.cursor(line)
}
defineExpose({
  changeTask: (change: TaskChange) => props.markdownSource && editor.value?.changeTask(change),
  splitReader: computed(() => layout.value?.reader ?? null),
  area: computed(() => code.value?.area ?? null),
  place,
  cursor: () => editor.value?.cursor()
})
</script>
<template>
  <MarkdownView
    v-if="asMarkdown && !markdownSource && html !== undefined"
    class="markdown"
    :html="html"
    :context="context"
  />
  <LoadingNotice
    v-else-if="asMarkdown && !markdownSource && pending"
    class="notice"
    :label="t.files.preview.rendering"
  />
  <FilePreviewCode
    v-else-if="!markdownSource"
    ref="code"
    :text="text"
    :html="html"
    :editable="editable"
    @input="emit('input', $event)"
  />
  <KeepAlive>
    <MarkdownSplit
      v-if="markdownSource && text !== undefined"
      ref="layout"
      v-model:coupled="coupled"
      :split="asMarkdown"
    >
      <MarkdownEditor
        ref="editor"
        @cursor="cursorMoved"
        :path="context.path"
        :text="text"
        :editable="editable"
        @input="emit('input', $event)"
      />
      <template #reader>
        <MarkdownView v-if="html !== undefined" class="markdown" :html="html" :context="context" />
        <LoadingNotice v-else-if="pending" class="notice" :label="t.files.preview.rendering" />
        <pre v-else>{{ text }}</pre>
      </template>
    </MarkdownSplit>
  </KeepAlive>
</template>
<style scoped>
.markdown {
  padding: 16px clamp(16px, 4vw, 40px) 24px;
}
</style>
