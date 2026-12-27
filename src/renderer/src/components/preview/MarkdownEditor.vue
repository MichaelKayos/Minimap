<script setup lang="ts">
/** Der Editor kennt nur den Entwurf. Speichern und Konflikte bleiben bei FilePreview. */
import { onMounted, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { Compartment, EditorState, Transaction } from '@codemirror/state'
import { EditorView, highlightWhitespace } from '@codemirror/view'
import { isolateHistory } from '@codemirror/commands'
import type { TaskChange } from '../../preview/document-tasks'
import { openSearchPanel } from '@codemirror/search'
import { toLf } from '../../../../shared/text-shape'
import { useImageInsertion } from '../../composables/use-image-insertion'
import AppIcon from '../ui/AppIcon.vue'
import ImageInsertDialog from './ImageInsertDialog.vue'
import { useMarkdownSuggestions } from '../../composables/use-markdown-suggestions'
import { useMessages } from '../../composables/use-i18n'
import { api } from '../../app/api'
import { blockCompletion } from '../../preview/markdown-slash'
import { applyFormat, type FormatAction } from '../../preview/markdown-format'
import { writingDefaults, writingExtensions } from '../../preview/markdown-writing'
import MarkdownWriting from './MarkdownWriting.vue'
import { markdownExtensions, placeSelection } from '../../preview/markdown-editor'
import type { LineTarget } from '../../preview/line-target'
import { cursorOf, type FileCursor } from '../../preview/file-cursor'

const props = defineProps<{ text: string; editable: boolean; path?: string | undefined }>()
const emit = defineEmits<{ input: [text: string]; cursor: [cursor: FileCursor] }>()
const t = useMessages()
const host = useTemplateRef<HTMLElement>('host')
const whitespace = ref(false)
const spaces = new Compartment()
const options = new Compartment()
const writing = ref(writingDefaults())
function format(action: FormatAction) {
  if (view) applyFormat(view, action)
}
const { suggestions, blocked, incomplete } = useMarkdownSuggestions(
  () => props.path,
  () => view
)
const preferences = () => [
  props.editable ? blockCompletion(t.value.files.writing, writing.value.slash, suggestions) : [],
  props.editable ? writingExtensions(writing.value, api.host.id) : [],
  EditorState.readOnly.of(!props.editable),
  EditorView.editable.of(props.editable),
  EditorView.contentAttributes.of({
    'aria-label': t.value.files.editing.textArea,
    'aria-readonly': String(!props.editable),
    tabindex: '0',
    spellcheck: 'false'
  }),
  EditorState.phrases.of(t.value.files.codeMirror.phrases)
]
let view: EditorView | undefined
const { pending, folder, dragOver, receive, insert, close } = useImageInsertion(
  () => (props.editable ? props.path : undefined),
  () => view
)

onMounted(() => {
  view = new EditorView({
    parent: host.value!,
    doc: toLf(props.text),
    extensions: [
      markdownExtensions(),
      options.of(preferences()),
      spaces.of([]),
      EditorView.updateListener.of((update) => {
        if (update.selectionSet && update.view.hasFocus) {
          const { doc, selection } = update.state
          emit(
            'cursor',
            cursorOf((offset) => doc.lineAt(offset).number, selection.main.anchor, selection.main.head)
          )
        }
        if (
          update.docChanged &&
          props.editable &&
          !update.transactions.some((tr) => tr.annotation(Transaction.remote))
        ) {
          emit('input', update.state.doc.toString())
        }
      })
    ]
  })
})
watch(
  () => toLf(props.text),
  (text) => {
    if (!view || view.state.doc.toString() === text) return
    const selection = view.state.selection.main
    const limit = (pos: number) => Math.min(pos, text.length)
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: text },
      selection: { anchor: limit(selection.anchor), head: limit(selection.head) },
      annotations: [Transaction.remote.of(true), Transaction.addToHistory.of(false)]
    })
  }
)
watch([() => props.editable, t, writing], () => view?.dispatch({ effects: options.reconfigure(preferences()) }))
watch(whitespace, (on) => view?.dispatch({ effects: spaces.reconfigure(on ? highlightWhitespace() : []) }))
onBeforeUnmount(() => view?.destroy())

function find(): void {
  if (view) openSearchPanel(view)
}
function place(target: LineTarget): void {
  if (view) placeSelection(view, target)
}
function cursor() {
  if (!view) return undefined
  const { anchor, head } = view.state.selection.main
  return { anchor, head, line: view.state.doc.lineAt(head).number, scrollTop: view.scrollDOM.scrollTop }
}
function scrollSource() {
  const editor = view
  if (!editor) return undefined
  return {
    scroller: editor.scrollDOM,
    lineTop: (line: number) => {
      const doc = editor.state.doc
      return editor.lineBlockAt(doc.line(Math.min(doc.lines, line)).from).top + editor.documentPadding.top
    }
  }
}
function changeTask(change: TaskChange) {
  if (!view || view.state.readOnly || view.state.doc.toString() !== props.text) return false
  view.dispatch({
    changes: { from: change.offset, to: change.offset + 1, insert: change.to },
    annotations: isolateHistory.of('full')
  })
  return true
}
defineExpose({ changeTask, scrollSource, place, cursor, focus: () => view?.focus() })
</script>
<template>
  <div class="markdown-editor">
    <div class="source-tools">
      <button
        class="icon-button"
        type="button"
        :title="t.files.codeMirror.search"
        :aria-label="t.files.codeMirror.search"
        @click="find"
      >
        <AppIcon name="search" />
      </button>
      <label><input v-model="whitespace" type="checkbox" /> {{ t.files.codeMirror.whitespace }}</label>
      <MarkdownWriting v-if="editable" v-model="writing" @format="format" />
    </div>
    <span v-if="blocked || incomplete" role="status" class="notice">{{
      blocked ? t.files.markdown.missingTarget : t.files.markdown.incomplete
    }}</span>
    <div
      ref="host"
      class="source-editor"
      @paste.capture="receive"
      @dragover.capture="dragOver"
      @drop.capture="receive"
    ></div>
    <ImageInsertDialog
      v-if="pending"
      :key="pending.id"
      :file="pending.file"
      :path="pending.path"
      :folder="folder"
      :current="pending.current"
      @close="close"
      @insert="insert"
    />
  </div>
</template>
<style scoped>
.markdown-editor {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.source-tools {
  min-width: 0;
  max-height: 45%;
  overflow: auto;
  display: flex;
  align-items: center;
  gap: 4px 12px;
  flex-wrap: wrap;
  padding: 4px 8px;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
  font-size: var(--text-s);
}
.source-tools :deep(label) {
  display: flex;
  gap: 4px;
  min-height: 28px;
  cursor: pointer;
  align-items: center;
}
.source-tools :deep(input[type='checkbox']) {
  margin: 0;
}
.source-tools :deep(.icon-button) {
  outline-offset: 1px;
}
.source-editor {
  flex: 1;
  min-height: 0;
}
.source-editor :deep(.cm-editor) {
  height: 100%;
  font-size: var(--text-m);
}
.source-editor :deep(.cm-scroller) {
  font-family: var(--mono);
}
.source-editor :deep(.cm-gutters),
.source-editor :deep(.cm-panels) {
  background: var(--inset);
  color: inherit;
  border-color: var(--line);
}
.source-editor :deep(.cm-panels) {
  max-height: 50%;
  overflow: auto;
  font-family: var(--sans);
}
.source-editor :deep(.cm-panel label),
.source-editor :deep(.cm-panel .cm-button),
.source-editor :deep(.cm-panel .cm-textfield) {
  font-size: var(--text-s);
}
.source-editor :deep(.cm-panel .cm-button),
.source-editor :deep(.cm-panel .cm-textfield) {
  max-width: 100%;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
  background: var(--surface);
}
.source-editor :deep(.cm-panel .cm-button:hover) {
  background: var(--hover);
}
.source-editor :deep(.cm-activeLine),
.source-editor :deep(.cm-activeLineGutter) {
  background: color-mix(in srgb, var(--accent) 10%, transparent);
}
/* Die aktive Zeile liegt über der Markierung und würde deren Kontrast senken. */
.source-editor :deep(.cm-scroller:has(.cm-selectionBackground) .cm-activeLine) {
  background: transparent;
}
.source-editor :deep(.cm-content) {
  caret-color: currentColor;
}
.source-editor :deep(.cm-editor.cm-focused) {
  outline: 1px solid var(--accent);
  outline-offset: -1px;
}
.source-editor :deep(.cm-tooltip-autocomplete) {
  max-width: 100%;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  overflow: hidden;
  font-family: var(--sans);
}
.source-editor :deep(.cm-tooltip-autocomplete ul li[aria-selected]) {
  color: var(--accent);
  background: var(--selected);
}
</style>
