<script setup lang="ts">
import { computed, ref } from 'vue'
import { api } from '../../app/api'
import NativeMessage from './NativeMessage.vue'
import { renderMessageMarkdown, type LinkReferences } from '../../preview/markdown-message'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import { grouped, type NativeRow } from '../../sessions/native-timeline'
import NativeActivity from './NativeActivity.vue'
import NativeExploration from './NativeExploration.vue'
import { useEnvironmentStore } from '../../stores/environment'
import NativeForkButton from './NativeForkButton.vue'
import NativeTranscriptIntro from './NativeTranscriptIntro.vue'
import { mailTranscript } from '../../sessions/mail-transcript'
import type { MailJob } from '../../../../shared/sessions/native-mail'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import NativeBlock from './NativeBlock.vue'
import NativeReasoning from './NativeReasoning.vue'
import { inertHtml } from '../../sessions/native-block-view'
import { useNativeBlockHtml } from '../../composables/use-native-block-html'
import { reviewTargets, type ReviewTarget } from '../../sessions/native-review-targets'
import { answerView, shownAnswer, type ShownAnswer } from '../../sessions/streaming-answer'
const props = defineProps<{
  mailJobs?: MailJob[] | undefined
  rows: NativeRow[]
  ready: boolean
  provider?: string | undefined
  observing?: boolean
  ended?: boolean
  cwd?: string | undefined
  /** Der Stand der Session, an den Inhaltsblöcke Aktionen binden; fehlt beim Beobachten. */
  live?: NativeSnapshot | undefined
}>()
const emit = defineEmits<{
  quote: [text: string]
  review: [sequence: number, trigger: HTMLElement, line?: number]
  restore: [text: string, retry: boolean, source: EventTarget | null]
  fork: [commandId: string]
}>()
const environment = useEnvironmentStore()
const folder = computed(() => props.cwd ?? environment.environment?.path)
const editing = ref(false)
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
function renderBlock(text: string, references?: LinkReferences) {
  try {
    return inertHtml(renderMessageMarkdown(text, currentLanguage(), references))
  } catch {
    return undefined
  }
}

// Die laufende Antwort zeigt ihre fertigen Blöcke schon gesetzt, den offenen Rest als Klartext
// (native-agent-sessions/55). Schon gesetzte Blöcke und Nachrichten bei weiteren Textfragmenten nicht erneut parsen.
const answers = computed<Map<string, ShownAnswer>>((previous) => {
  const language = currentLanguage()
  const result = new Map<string, ShownAnswer>()
  for (const row of props.rows) {
    if (row.kind !== 'assistant' || !row.text) continue
    const streaming = !props.ready && row.state === 'streaming'
    result.set(row.id, shownAnswer(previous?.get(row.id), { text: row.text, language, streaming }, renderBlock))
  }
  return result
})
const blockHtml = useNativeBlockHtml(() => props.rows)
// Die geänderten Dateien dieser Session: Ziele für Belegsprünge aus Code, Diff und Testausgabe.
// Gleiche Ziele behalten ihr Array, damit nicht jede Zeile ihre Ausgabe bei jedem Fragment neu durchsucht.
const targets = computed<ReviewTarget[]>((previous) => {
  const next = reviewTargets(props.rows)
  const same =
    previous?.length === next.length && next.every((item, index) => item.sequence === previous[index]?.sequence)
  return same && previous ? previous : next
})
const copied = ref<string>()
const copyFailed = ref(false)
const showIntro = computed(() => !props.rows.length && !props.mailJobs?.length && props.ready)
const canFork = (id: string) => !props.observing && id.startsWith('u') && !!(props.ready || props.ended)
const displayRows = computed(() => {
  let prompt: string | undefined
  return grouped(mailTranscript(props.rows, props.mailJobs)).map((row) => {
    if (row.kind === 'exploration' || row.kind === 'changes' || row.kind === 'reasoning') return row
    if (row.kind === 'block') return { ...row, copyLabel: copied.value === row.id ? t.value.copied : t.value.copy }
    if (row.kind === 'event') return { ...row, prompt, retryable: !props.observing && !props.ended && !!prompt }
    if (row.kind === 'user') prompt = row.text
    return {
      ...row,
      references: row.kind === 'user' ? row.references : undefined,
      cwd: row.cwd ?? props.cwd,
      fork: canFork(row.id),
      ...answerView(answers.value.get(row.id)),
      author:
        row.kind === 'user'
          ? t.value.you
          : props.provider && providerName(props.provider, messages.value.providerSettings),
      copyLabel: copied.value === row.id ? t.value.copied : t.value.copy
    }
  })
})
type DisplayRow = (typeof displayRows.value)[number]
/** Gleichartige Aktionen in Folge stehen als eine Gruppe. */
const isGroup = (row: DisplayRow): row is Extract<DisplayRow, { kind: 'exploration' | 'changes' }> =>
  row.kind === 'exploration' || row.kind === 'changes'
/** Beendet oder nur beobachtet: Die Nachrichten bieten kein Fortsetzen an. */
const closed = computed(() => !!props.ended || !!props.observing)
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
    <NativeTranscriptIntro v-if="showIntro" :folder="folder" />
    <template v-for="row in displayRows" :key="row.id">
      <NativeExploration
        :data-row="row.id"
        v-if="isGroup(row)"
        :kind="row.kind"
        :items="row.items"
        :copied="copied"
        :targets="targets"
        @copy="copy"
        @review="(sequence, trigger, line) => $emit('review', sequence, trigger, line)"
      />
      <NativeActivity
        :data-row="row.id"
        v-else-if="row.kind === 'event'"
        :event="row.event"
        :provider="provider"
        :had-failure="row.hadFailure"
        :recovered="!!row.recovered"
        :copied="copied === row.id"
        @copy="copy(row.id, $event)"
        :retryable="row.retryable"
        :targets="targets"
        @restore="emit('restore', row.prompt!, true, $event)"
        @review="(sequence, trigger, line) => $emit('review', sequence, trigger, line)"
      />
      <NativeReasoning :data-row="row.id" v-else-if="row.kind === 'reasoning'" :row="row" />
      <NativeBlock
        :data-row="row.id"
        v-else-if="row.kind === 'block'"
        :row="row"
        :html="blockHtml(row.block)"
        :copy-label="row.copyLabel"
        :live="live"
        :targets="targets"
        @copy="copy(row.id, $event)"
        @quote="emit('quote', $event)"
        @review="(sequence, trigger, line) => $emit('review', sequence, trigger, line)"
      />
      <NativeMessage
        :data-row="row.id"
        v-else-if="row.text !== undefined"
        v-model:editing="editing"
        :text="row.text"
        :kind="row.kind"
        :author="row.author"
        :html="row.html"
        :rest="row.rest"
        :copy-label="row.copyLabel"
        :copied="copied === row.id"
        :references="row.references"
        :cwd="row.cwd"
        :ended="closed"
        @copy="copy(row.id, $event)"
        @quote="emit('quote', $event)"
        @restore="emit('restore', row.text!, false, $event)"
      >
        <NativeForkButton :shown="row.fork" @fork="emit('fork', row.id.slice(1))" />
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
</style>
