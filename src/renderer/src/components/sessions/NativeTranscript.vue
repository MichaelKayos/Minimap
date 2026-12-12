<script setup lang="ts">
import { computed, ref } from 'vue'
import { api } from '../../app/api'
import MarkdownView from '../preview/MarkdownView.vue'
import { renderMessageMarkdown } from '../../preview/markdown'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import type { NativeRow } from '../../composables/use-native-stream'
import NativeActivity from './NativeActivity.vue'
const props = defineProps<{
  rows: NativeRow[]
  texts: Map<string, string>
  ready: boolean
  provider?: string | undefined
}>()
defineEmits<{ quote: [text: string]; review: [sequence: number, trigger: HTMLElement] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
function renderAnswer(text: string) {
  try {
    // Auch Weblinks aus Agentenantworten bleiben im Chat inaktiv.
    return renderMessageMarkdown(text, currentLanguage()).trimEnd().replaceAll(' href="', ' data-href="')
  } catch {
    return undefined
  }
}

// Während der Übertragung bleibt die letzte Antwort Klartext. Schon gesetzte
// Nachrichten bei weiteren Textfragmenten nicht erneut parsen.
type Answers = Map<string, { text: string; html: string | undefined; language: string }>
const answers = computed<Answers>((previous) => {
  const language = currentLanguage()
  const result: Answers = new Map()
  for (const row of props.rows) {
    if (row.kind !== 'assistant' || (!props.ready && row === props.rows.at(-1))) continue
    const text = props.texts.get(row.id)
    if (!text) continue
    const cached = previous?.get(row.id)
    result.set(
      row.id,
      cached?.text === text && cached.language === language ? cached : { text, language, html: renderAnswer(text) }
    )
  }
  return result
})
const copied = ref<string>()
const copyFailed = ref(false)
const displayRows = computed(() =>
  props.rows.map((row) => {
    if (row.kind === 'event') return row
    return {
      ...row,
      text: props.texts.get(row.id),
      html: answers.value.get(row.id)?.html,
      author: row.kind === 'user' ? t.value.you : props.provider,
      copyLabel: copied.value === row.id ? t.value.copied : t.value.copy
    }
  })
)
async function copy(id: string, text: string) {
  copied.value = undefined
  try {
    copyFailed.value = !(await api.clipboard.writeText(text)).ok
    if (!copyFailed.value) copied.value = id
  } catch {
    copyFailed.value = true
  }
}
</script>
<template>
  <div class="column transcript">
    <p v-if="!rows.length && ready" class="empty">{{ t.empty }}</p>
    <template v-for="row in displayRows" :key="row.id">
      <NativeActivity
        v-if="row.kind === 'event'"
        :event="row.event"
        @review="(sequence, trigger) => $emit('review', sequence, trigger)"
      />
      <article v-else-if="row.text !== undefined" :class="row.kind" :aria-label="row.author">
        <MarkdownView v-if="row.html" class="answer" dir="auto" :html="row.html" />
        <p v-else dir="auto">{{ row.text }}</p>
        <div class="tools">
          <button class="button quiet" type="button" @click="copy(row.id, row.text!)">
            {{ row.copyLabel }}
          </button>
          <button class="button quiet" type="button" @click="$emit('quote', row.text!)">
            {{ t.reply }}
          </button>
        </div>
      </article>
    </template>
    <p v-if="copyFailed" role="alert">{{ t.copyFailed }}</p>
  </div>
</template>
<style scoped>
.tools {
  display: flex;
  align-items: center;
  min-width: 0;
}
.transcript {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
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
.empty {
  text-align: center;
  color: var(--muted);
}
.user {
  align-self: flex-end;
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
article:is(:hover, :focus-within) .tools {
  opacity: 1;
  pointer-events: auto;
}
.tools .button {
  min-height: 26px;
  padding: 3px 6px;
  font-size: var(--text-s);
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
