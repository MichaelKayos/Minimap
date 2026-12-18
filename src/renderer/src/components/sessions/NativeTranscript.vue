<script setup lang="ts">
import { computed, ref } from 'vue'
import { api } from '../../app/api'
import NativeMessage from './NativeMessage.vue'
import { renderMessageMarkdown } from '../../preview/markdown'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { grouped, type NativeRow } from '../../sessions/native-timeline'
import NativeActivity from './NativeActivity.vue'
import NativeExploration from './NativeExploration.vue'
import { useEnvironmentStore } from '../../stores/environment'
import AppIcon from '../ui/AppIcon.vue'
import { mailTranscript } from '../../sessions/mail-transcript'
import type { MailJob } from '../../../../shared/sessions/native-mail'
const props = defineProps<{
  mailJobs?: MailJob[] | undefined
  rows: NativeRow[]
  texts: Map<string, string>
  ready: boolean
  provider?: string | undefined
  observing?: boolean
  ended?: boolean
  cwd?: string | undefined
}>()
const emit = defineEmits<{
  quote: [text: string]
  review: [sequence: number, trigger: HTMLElement]
  restore: [text: string, retry: boolean, source: EventTarget | null]
  fork: [commandId: string]
}>()
const environment = useEnvironmentStore()
const folder = computed(() => props.cwd ?? environment.environment?.path)
const editing = ref(false)
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
function renderAnswer(text: string) {
  try {
    // Weblinks und Bildquellen aus Agentenantworten bleiben im Chat inaktiv.
    return renderMessageMarkdown(text, currentLanguage())
      .trimEnd()
      .replaceAll(' href="', ' data-href="')
      .replaceAll(' data-image-source="', ' data-inert-image="')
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
const showIntro = computed(() => !props.rows.length && !props.mailJobs?.length && props.ready)
const canFork = (id: string) => !props.observing && id.startsWith('u') && !!(props.ready || props.ended)
const displayRows = computed(() => {
  let prompt: string | undefined
  return grouped(mailTranscript(props.rows, props.mailJobs)).map((row) => {
    if (row.kind === 'exploration') return row
    if (row.kind === 'event') return { ...row, prompt, retryable: !props.observing && !props.ended && !!prompt }
    const text = row.text ?? props.texts.get(row.id)
    if (row.kind === 'user') prompt = text
    return {
      ...row,
      text,
      cwd: row.cwd ?? props.cwd,
      fork: canFork(row.id),
      html: answers.value.get(row.id)?.html,
      author: row.kind === 'user' ? t.value.you : props.provider,
      copyLabel: copied.value === row.id ? t.value.copied : t.value.copy
    }
  })
})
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
    <div v-if="showIntro" class="empty">
      <h2>{{ t.empty }}</h2>
      <p v-if="folder" class="folder"><AppIcon name="folder" /><bdi>{{ folder }}</bdi></p>
      <p>{{ t.emptyHint }}</p>
    </div>
    <template v-for="row in displayRows" :key="row.id">
      <NativeExploration v-if="row.kind === 'exploration'" :items="row.items" :copied="copied" @copy="copy" />
      <NativeActivity
        v-else-if="row.kind === 'event'"
        :event="row.event"
        :provider="provider"
        :had-failure="row.hadFailure"
        :recovered="!!row.recovered"
        :copied="copied === row.id"
        @copy="copy(row.id, $event)"
        :retryable="row.retryable"
        @restore="emit('restore', row.prompt!, true, $event)"
        @review="(sequence, trigger) => $emit('review', sequence, trigger)"
      />
      <NativeMessage
        v-else-if="row.text !== undefined"
        v-model:editing="editing"
        :text="row.text"
        :kind="row.kind"
        :author="row.author"
        :html="row.html"
        :copy-label="row.copyLabel"
        :references="row.references"
        :cwd="row.cwd"
        :ended="ended || observing"
        @copy="copy(row.id, $event)"
        @quote="emit('quote', $event)"
        @restore="emit('restore', row.text!, false, $event)"
      >
        <button v-if="row.fork" class="button quiet fork small" type="button" @click="emit('fork', row.id.slice(1))">
          {{ messages.nativeFork.action }}
        </button>
      </NativeMessage>
    </template>
    <p v-if="copyFailed" role="alert">{{ t.copyFailed }}</p>
  </div>
</template>
<style scoped>
.transcript {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
p {
  white-space: pre-wrap;
  margin: 0;
}
.empty {
  margin-block: clamp(12px, 8vh, 72px);
  display: grid;
  gap: 8px;
  color: var(--muted);
}
.empty h2 {
  font-size: var(--text-l);
  margin: 0;
  color: var(--text);
  text-wrap: balance;
}
.folder {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
.folder :deep(svg) {
  flex: none;
  width: 16px;
  height: 16px;
}
</style>
