<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { NativeDraft } from '../../../../shared/contract/native'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import MarkdownView from '../preview/MarkdownView.vue'
import NativeSaveAnswer from './NativeSaveAnswer.vue'
import NativeSubmitted from './NativeSubmitted.vue'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{
  kind: 'assistant' | 'user'
  text: string
  html: string | undefined
  author: string | undefined
  copyLabel: string
  cwd: string | undefined
  references: NativeDraft['references'] | undefined
  ended: boolean
}>()
const emit = defineEmits<{ copy: [text: string]; quote: [text: string]; restore: [trigger: EventTarget | null] }>()
const editing = defineModel<boolean>('editing', { required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const open = useOpenFile()
const saved = ref<string>()
const saving = ref(false)
const excerpt = ref<string>()
const field = useTemplateRef('field')
const validQuote = computed(() => !!excerpt.value?.trim() && excerpt.value.length <= 4096)
let trigger: HTMLElement | undefined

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
    <MarkdownView v-if="html" data-find-text class="answer" dir="auto" :html="html" :context="{ profile: 'chat' }" />
    <p v-else data-find-text dir="auto">{{ text }}</p>
    <NativeSubmitted v-if="references?.length" :references="references" :cwd="cwd" />
    <button v-if="saved" type="button" class="button quiet saved" @click="open(saved!)">
      <AppIcon name="file" />{{ saved }}
    </button>
    <div class="tools">
      <slot />
      <button class="button quiet small" type="button" @click="emit('copy', text)">
        {{ copyLabel }}
      </button>
      <button
        v-if="kind === 'assistant' && html !== undefined"
        class="button quiet save small"
        type="button"
        :disabled="editing"
        @click="edit($event)"
      >
        {{ t.saveAnswer }}
      </button>
      <button
        v-if="kind === 'user' && !ended"
        type="button"
        class="button quiet edit-prompt small"
        :title="t.editHint"
        :disabled="editing"
        @click="emit('restore', $event.currentTarget)"
      >
        {{ t.editPrompt }}
      </button>
      <button v-if="!ended" class="button quiet small" type="button" :disabled="editing" @click="edit($event, text)">
        {{ t.reply }}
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
}
.tools {
  display: flex;
  align-items: center;
  min-width: 0;
  transition: opacity 140ms ease;
  gap: 2px;
  opacity: 0;
  pointer-events: none;
  flex-wrap: wrap;
  margin-bottom: -8px;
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
.tools .button,
.tools :slotted(.fork) {
  color: var(--muted);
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
