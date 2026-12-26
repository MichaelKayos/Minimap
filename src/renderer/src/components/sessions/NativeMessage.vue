<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { NativeDraft } from '../../../../shared/contract/native'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import MarkdownView from '../preview/MarkdownView.vue'
import NativeSaveAnswer from './NativeSaveAnswer.vue'
import NativeSubmitted from './NativeSubmitted.vue'
import AppIcon from '../ui/AppIcon.vue'
import CodeCopy from './CodeCopy.vue'
import { Check, Copy, FileDown, Pencil, Reply } from '@lucide/vue'

defineProps<{
  kind: 'assistant' | 'user'
  text: string
  html: string | undefined
  /** Beim Streamen der offene Rest als Klartext hinter den fertigen Blöcken (native-agent-sessions/55). */
  rest?: string | undefined
  author: string | undefined
  copyLabel: string
  copied: boolean
  cwd: string | undefined
  references: NativeDraft['references'] | undefined
  ended: boolean
}>()
const emit = defineEmits<{ copy: [text: string]; quote: [text: string]; restore: [trigger: EventTarget | null] }>()
const editing = defineModel<boolean>('editing', { required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const open = useOpenFile({ fromTerminal: true })
const saved = ref<string>()
const saving = ref(false)
const excerpt = ref<string>()
const field = useTemplateRef('field')
const answer = useTemplateRef<HTMLElement>('answer')
const validQuote = computed(() => !!excerpt.value?.trim() && excerpt.value.length <= 4096)
let trigger: HTMLElement | undefined

const copyCode = async (text: string) => !!(await api.clipboard.writeText(text).catch(() => undefined))?.ok

function edit(event: MouseEvent, quote?: string) {
  if (quote !== undefined && quote.length <= 4096) return emit('quote', quote)
  if (event.currentTarget instanceof HTMLElement) trigger = event.currentTarget
  editing.value = true
  if (quote === undefined) saving.value = true
  else {
    excerpt.value = quote
    void nextTick(() => field.value?.focus())
  }
}
function cancel() {
  editing.value = false
  saving.value = false
  excerpt.value = undefined
  void nextTick(() => trigger?.focus())
}
function useQuote() {
  if (!validQuote.value || !excerpt.value) return
  emit('quote', excerpt.value)
  excerpt.value = undefined
  editing.value = false
}
function created(path: string) {
  saved.value = path
  saving.value = false
  editing.value = false
}
</script>
<template>
  <article :class="kind" :aria-label="author">
    <div v-if="html" ref="answer" class="answer-host">
      <MarkdownView data-find-text class="answer" dir="auto" :html="html" :context="{ profile: 'chat' }" />
      <CodeCopy :root="answer" :html="html" :write="copyCode" />
    </div>
    <p v-if="!html || rest" data-find-text dir="auto" :class="{ rest }">{{ rest ?? text }}</p>
    <NativeSubmitted v-if="references?.length" :references="references" :cwd="cwd" />
    <button v-if="saved" type="button" class="button quiet saved" @click="open(saved!)">
      <AppIcon name="file" />{{ saved }}
    </button>
    <div class="tools">
      <slot />
      <button
        class="icon-button copy"
        type="button"
        :aria-label="copyLabel"
        :title="copyLabel"
        @click="emit('copy', text)"
      >
        <Check v-if="copied" aria-hidden="true" /><Copy v-else aria-hidden="true" />
      </button>
      <button
        v-if="kind === 'assistant' && html !== undefined && rest === undefined"
        class="icon-button save"
        type="button"
        :aria-label="t.saveAnswer"
        :title="t.saveAnswer"
        :disabled="editing"
        @click="edit($event)"
      >
        <FileDown aria-hidden="true" />
      </button>
      <button
        v-if="kind === 'user' && !ended"
        type="button"
        class="icon-button edit-prompt"
        :aria-label="t.editPrompt"
        :title="t.editHint"
        :disabled="editing"
        @click="emit('restore', $event.currentTarget)"
      >
        <Pencil aria-hidden="true" />
      </button>
      <button
        v-if="!ended"
        class="icon-button reply"
        type="button"
        :aria-label="t.reply"
        :title="t.reply"
        :disabled="editing"
        @click="edit($event, text)"
      >
        <Reply aria-hidden="true" />
      </button>
    </div>
    <NativeSaveAnswer v-if="saving" :text="text" @close="cancel" @saved="created" />
    <form v-if="excerpt !== undefined" @submit.prevent="useQuote" @keydown.esc.stop.prevent="cancel">
      <label>{{ t.excerpt }}<textarea ref="field" v-model="excerpt" rows="6"></textarea></label>
      <span>{{ excerpt.length }} / 4096</span>
      <button type="submit" class="button" :disabled="!validQuote">
        {{ t.useExcerpt }}
      </button>
      <button type="button" class="button quiet" @click="cancel">{{ t.cancel }}</button>
    </form>
  </article>
</template>
<style scoped>
article {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
  max-width: 72ch;
  line-height: 1.65;
  font-size: var(--text-base);
}
p {
  white-space: pre-wrap;
  margin: 0;
}

.saved {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
  color: var(--accent);
  white-space: normal;
  max-width: 100%;
}
.saved :deep(svg) {
  flex: none;
  width: 16px;
  height: 16px;
}
form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: var(--text-m);
}
label,
textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
}
.user {
  align-self: flex-end;
  min-width: 0;
  max-width: min(91%, 57ch);
}
.user p {
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
}
.user .tools {
  justify-content: flex-end;
  margin-inline-start: 0;
}
/* Kleine Symbolknöpfe unter der Nachricht, mit Abstand zur letzten Zeile. */
.tools {
  display: flex;
  align-items: center;
  min-width: 0;
  transition: opacity 140ms ease;
  gap: 2px;
  opacity: 0;
  pointer-events: none;
  flex-wrap: wrap;
  /* Nur zur Seite hin bündig, an der die Knöpfe stehen: nach rechts gezogen liefe der Verlauf in schmalen Feldern über (testarchitektur/84). */
  margin-inline-start: -4px;
}
.tools .icon-button,
.tools :slotted(.icon-button) {
  width: 24px;
  height: 24px;
  color: var(--muted);
}
.tools .icon-button :deep(svg),
.tools :slotted(.icon-button svg) {
  width: 14px;
  height: 14px;
}
.answer-host {
  min-width: 0;
}
/* Codeblöcke der Antwort: eingelassen, ruhig, ohne Umbruch. Rahmen aus CodeCopy.vue, der Knopf oben rechts erst unter der Maus. */
.answer-host :deep(.chat-code pre) {
  margin: 0;
  padding: 10px 14px;
  border: 1px solid var(--line);
  font-size: var(--text-s);
  line-height: 1.55;
  white-space: pre;
  overflow-wrap: normal;
}
.answer-host :deep(.chat-code pre code) {
  font-size: inherit;
}
.answer-host :deep(.chat-code) {
  position: relative;
  margin-block: 12px;
  min-width: 0;
}
.answer-host :deep(.chat-code-copy) {
  position: absolute;
  top: 6px;
  right: 6px;
  opacity: 0;
  transition: opacity 140ms ease;
}
.answer-host :deep(.chat-code:is(:hover, :focus-within) .chat-code-copy) {
  opacity: 1;
}
.answer-host :deep(.chat-code-copy .icon-button) {
  width: 26px;
  height: 26px;
  background: var(--inset);
  border-color: var(--line);
}
.answer-host :deep(.chat-code-copy svg) {
  width: 14px;
  height: 14px;
}
@media (hover: none) {
  .answer-host :deep(.chat-code-copy) {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .answer-host :deep(.chat-code-copy) {
    transition: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .tools {
    transition: none;
  }
}
article:hover .tools,
article:focus-within .tools {
  opacity: 1;
  pointer-events: auto;
}
.answer {
  overflow-wrap: anywhere;
}
.answer :deep(> :first-child) {
  margin-top: 0;
}
.answer :deep(> :last-child) {
  margin-bottom: 0;
}
.answer-host + .rest {
  margin-top: 1em;
}
.answer :deep(table) {
  display: block;
  overflow-x: auto;
}
.answer :deep(:is(h1, h2, h3)) {
  font-size: 1.12em;
  line-height: 1.4;
}
@media (hover: none) {
  .tools {
    opacity: 1;
    pointer-events: auto;
  }
}
</style>
