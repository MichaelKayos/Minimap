<script setup lang="ts">
import { computed } from 'vue'
import { entryInside, isRelativeInside, pathPlatformFor } from '../../../../shared/path-containment'
import { api } from '../../app/api'
import { useOpenFile } from '../../composables/use-open-file'
import { useEnvironmentStore } from '../../stores/environment'
import NativeElapsed from './NativeElapsed.vue'
import NativeToolOutput from './NativeToolOutput.vue'
import NativeNewSession from './NativeNewSession.vue'
import NativeActivityNotice from './NativeActivityNotice.vue'
import type { NativeEvent } from '../../../../shared/sessions/native-session'
import { activityNotice } from '../../sessions/native-activity'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{
  event: NativeEvent
  provider?: string | undefined
  hadFailure?: boolean
  retryable?: boolean
  recovered?: boolean
  copied?: boolean
}>()
const emit = defineEmits<{
  review: [sequence: number, trigger: HTMLElement]
  restore: [source: EventTarget | null]
  copy: [text: string]
}>()
const contextFull = computed(() => props.event.kind === 'failed' && props.event.reason === 'context-full')
const canRetry = computed(
  () => props.retryable && (props.event.kind === 'failed' || (props.event.kind === 'completed' && props.hadFailure))
)
function open(event: MouseEvent) {
  if (event.currentTarget instanceof HTMLElement) emit('review', props.event.sequence, event.currentTarget)
}
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const tool = computed(() => (props.event.kind === 'tool' ? props.event.tool : undefined))
const preview = useOpenFile()
const environment = useEnvironmentStore()
const path = computed(() => {
  const item = tool.value
  const target = item?.previewPath ?? (item?.action === 'file' ? item.target : undefined)
  const root = environment.environment?.path
  if (!root || !target || !item?.cwd || item.change === 'deleted') return undefined
  const absolute = isRelativeInside(target) ? item.cwd + '/' + target : target
  return entryInside(root, absolute, pathPlatformFor(api.host.id))
})
const output = computed(() => tool.value?.output?.text)
const failed = computed(() => tool.value?.status === 'failed' || !!tool.value?.exitCode)
const reviewable = computed(() => tool.value?.action === 'file' && !!tool.value.target)
const origin = computed(() => {
  const labels = t.value
  const sources = {
    proposal: labels.proposal,
    observed: labels.observed,
    provider: labels.review.patch,
    unknown: labels.activity.unknown
  }
  return sources[tool.value?.provenance ?? 'unknown']
})
const summary = computed(() => {
  const item = tool.value
  if (!item) return ''
  const label = item.action === 'file' ? origin.value : undefined
  const exit = item.exitCode === undefined ? undefined : t.value.exit + ' ' + item.exitCode
  const action =
    item.action === 'read' && item.exploration === 'search'
      ? messages.value.nativeExecution.search
      : t.value.tool[item.action]
  return [action, item.target, label, t.value.activity[item.status], exit].filter(Boolean).join(' · ')
})
const metadata = computed(() => {
  const item = tool.value
  if (!item) return []
  const labels = t.value
  const lines: string[] = []
  if (item.cwd) lines.push(item.cwd)
  if (item.change) lines.push(labels.review[item.change])
  if (item.action === 'command' && item.exitCode === undefined) {
    if (item.status !== 'running') lines.push(labels.review.unconfirmed)
    else if (!item.output?.text) lines.push(messages.value.nativeExecution.awaiting)
  }
  if (item.output?.truncated) lines.push(labels.truncated)
  return lines
})
const patchDetails = computed(() => {
  const item = tool.value
  if (!item?.diff) return []
  const labels = t.value.review
  const lines = item.action === 'file' ? [] : [origin.value]
  lines.push(labels.providerBase + ' · ' + (item.diff.base ?? t.value.activity.unknown))
  if (item.diff.coverage === 'partial') lines.push(labels.partial)
  if (item.diff.coverage === 'unknown') lines.push(labels.unknownCoverage)
  return lines
})
const facts = computed(() => [...metadata.value, ...patchDetails.value])
/** Ein Lauf ohne Fehler endet still: nur ein Haken, das Wort bleibt für Vorleser und Suche. */
const quiet = computed(() => props.event.kind === 'completed' && !props.hadFailure && !props.recovered)
const notice = computed(() =>
  activityNotice(props.event, messages.value, {
    provider: props.provider,
    hadFailure: props.hadFailure,
    recovered: props.recovered
  })
)
</script>
<template>
  <details v-if="tool">
    <summary data-find-text :class="{ failed, running: tool.status === 'running' }">
      {{ summary }}<NativeElapsed :tool="tool" />
    </summary>
    <p v-for="(fact, index) in facts" :key="index" data-find-text>{{ fact }}</p>
    <button v-if="reviewable" class="button" type="button" @click="open">
      {{ t.review.title }}
    </button>
    <button v-if="path" type="button" class="button quiet open-path" :title="path" @click="preview(path)">
      {{ messages.nativeExecution.open }}
    </button>
    <NativeToolOutput v-if="output" :text="output" :copied="!!copied" @copy="$emit('copy', $event)" />
    <pre v-if="tool.diff" data-find-text>{{ tool.diff.text }}</pre>
  </details>
  <!-- Denkschritte eines Modells, eingeklappt (ollama-integration/08, G20). -->
  <details v-else-if="event.kind === 'thinking-delta'" class="thinking">
    <summary data-find-text>{{ t.thinking }}</summary>
    <p data-find-text>{{ event.text }}</p>
  </details>
  <NativeActivityNotice v-else :notice="notice" :quiet="quiet" />
  <NativeNewSession v-if="contextFull" class="retry-task" />
  <button
    v-if="canRetry"
    class="button retry-task"
    type="button"
    :title="t.retryHint"
    @click="emit('restore', $event.currentTarget)"
  >
    {{ t.retryPrompt }}
  </button>
</template>
<style scoped>
details,
p {
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.6;
}
summary {
  cursor: pointer;
}
.thinking p {
  white-space: pre-wrap;
}
.retry-task {
  align-self: flex-start;
  font-size: var(--text-m);
  min-height: 28px;
  padding: 3px 8px;
}
.open-path {
  padding: 3px 8px;
  font-size: var(--text-m);
  min-height: 28px;
}
summary.running {
  color: var(--accent);
}
summary.failed {
  color: var(--red);
}
summary:hover {
  color: var(--text);
}
pre {
  user-select: text;
  overflow: auto;
  max-height: 14rem;
  padding: 10px 12px;
  background: var(--inset);
  border-radius: var(--radius-m);
  font-family: var(--mono);
  color: var(--text);
}
</style>
