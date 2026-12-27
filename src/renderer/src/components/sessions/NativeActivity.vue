<script setup lang="ts">
import { computed, ref } from 'vue'
import { pathPlatformFor } from '../../../../shared/path-containment'
import { api } from '../../app/api'
import { useOpenFile } from '../../composables/use-open-file'
import { useEnvironmentStore } from '../../stores/environment'
import NativeElapsed from './NativeElapsed.vue'
import NativeToolOutput from './NativeToolOutput.vue'
import NativeNewSession from './NativeNewSession.vue'
import NativeActivityNotice from './NativeActivityNotice.vue'
import type { NativeEvent } from '../../../../shared/sessions/native-session'
import { activityNotice, toolOutputsOf, toolPathOf } from '../../sessions/native-activity'
import { useMessages } from '../../composables/use-i18n'
import { firstChangedLine, outputEvidence, type ReviewTarget } from '../../sessions/native-review-targets'
import { languageName, languageOf } from '../../preview/language'
import { targets as providerTargets } from '../../../../shared/provider-settings'
// Die Kennung der Zeile (native-agent-sessions/53) gehört an den Eintrag, nicht an den Knopf daneben.
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  event: NativeEvent
  provider?: string | undefined
  hadFailure?: boolean
  retryable?: boolean
  recovered?: boolean
  copied?: boolean
  /** Die geänderten Dateien dieser Session, in deren Review eine Fundstelle springen kann. */
  targets?: readonly ReviewTarget[] | undefined
}>()
const emit = defineEmits<{
  review: [sequence: number, trigger: HTMLElement, line?: number]
  restore: [source: EventTarget | null]
  copy: [text: string]
}>()
const contextFull = computed(() => props.event.kind === 'failed' && props.event.reason === 'context-full')
const canRetry = computed(
  () => props.retryable && (props.event.kind === 'failed' || (props.event.kind === 'completed' && props.hadFailure))
)
function open(event: MouseEvent, sequence = props.event.sequence, line?: number) {
  if (event.currentTarget instanceof HTMLElement) emit('review', sequence, event.currentTarget, line)
}
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const tool = computed(() => (props.event.kind === 'tool' ? props.event.tool : undefined))
const preview = useOpenFile({ fromTerminal: true })
const environment = useEnvironmentStore()
const path = computed(() => toolPathOf(tool.value, environment.environment?.path, pathPlatformFor(api.host.id)))
const output = computed(() => tool.value?.output?.text)
// `copied` gilt für die ganze Zeile; „Kopiert“ steht nur an dem Teil, der kopiert wurde.
const lastCopied = ref<'output' | 'diff'>()
const copiedPart = (part: 'output' | 'diff') => !!props.copied && lastCopied.value === part
function copy(part: 'output' | 'diff', text: string) {
  lastCopied.value = part
  emit('copy', text)
}
const outputs = computed(() => toolOutputsOf(tool.value, messages.value.nativeExecution.copyDiff))
const failed = computed(() => tool.value?.status === 'failed' || !!tool.value?.exitCode)
const reviewable = computed(() => tool.value?.action === 'file' && !!tool.value.target)
// Die erste geänderte Zeile öffnet das vorhandene Review dort; ohne lesbaren Hunk öffnet es am Anfang.
const changedLine = computed(() =>
  reviewable.value && tool.value?.diff ? firstChangedLine(tool.value.diff.text) : undefined
)
const reviewLabel = computed(() =>
  changedLine.value ? messages.value.nativeExecution.reviewLine(changedLine.value) : t.value.review.title
)
const language = computed(() => {
  const target = tool.value?.action === 'file' ? tool.value.target : undefined
  const id = target ? languageOf(target.split(/[\\/]/).at(-1) ?? '') : undefined
  return id ? languageName(id) : undefined
})
const location = computed(() => {
  const parts = [language.value, changedLine.value && messages.value.nativeExecution.line(changedLine.value)]
  return tool.value?.diff ? parts.filter(Boolean).join(' · ') : ''
})
// Eine Fundstelle in der Ausgabe springt nur in das Review einer schon geänderten Datei dieser Session.
const evidence = computed(() =>
  tool.value?.action === 'command' && output.value ? outputEvidence(output.value, props.targets ?? []) : undefined
)
const origin = computed(() => {
  const labels = t.value
  const sources = {
    proposal: labels.proposal,
    observed: labels.observed,
    // Nur Codex meldet einen Patch; Claude meldet die fertige Änderung ohne Patch, bei Ollama führt Minimap sie
    // selbst aus. Beide heißen schlicht „Geändert“.
    provider: props.provider === providerTargets.chat.instanceId ? labels.review.patch : labels.changed,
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
  const confirmation = exit ?? (unconfirmed.value ? t.value.review.unconfirmed : undefined)
  return [action, item.target, label, t.value.activity[item.status], confirmation, base.value]
    .filter(Boolean)
    .join(' · ')
})
// Ein beendeter Befehl ohne bestätigten Exit-Code, etwa ein Build, sagt das schon in der eingeklappten Zeile.
const unconfirmed = computed(
  () => tool.value?.action === 'command' && tool.value.status !== 'running' && tool.value.exitCode === undefined
)
// Die Git-Basis eines Diffs bleibt auch eingeklappt sichtbar.
const base = computed(() => {
  const diff = tool.value?.diff
  return diff ? t.value.review.providerBase + ' · ' + (diff.base ?? t.value.activity.unknown) : undefined
})
const metadata = computed(() => {
  const item = tool.value
  if (!item) return []
  const labels = t.value
  const lines: string[] = []
  if (item.cwd) lines.push(item.cwd)
  if (item.change) lines.push(labels.review[item.change])
  // Ohne bestätigten Exit-Code nach dem Ende steht das schon in der Zusammenfassung.
  if (item.action === 'command' && item.status === 'running' && !item.output?.text)
    lines.push(messages.value.nativeExecution.awaiting)
  if (item.output?.truncated) lines.push(labels.truncated)
  return lines
})
const patchDetails = computed(() => {
  const item = tool.value
  if (!item?.diff) return []
  const labels = t.value.review
  const lines = item.action === 'file' ? [] : [origin.value]
  if (location.value) lines.push(location.value)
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
  <details v-if="tool" v-bind="$attrs">
    <summary data-find-text :class="{ failed, running: tool.status === 'running' }">
      {{ summary }}<NativeElapsed :tool="tool" />
    </summary>
    <p v-for="(fact, index) in facts" :key="index" data-find-text>{{ fact }}</p>
    <button v-if="reviewable" class="button" type="button" @click="open($event, event.sequence, changedLine)">
      {{ reviewLabel }}
    </button>
    <button v-if="evidence" class="button quiet" type="button" @click="open($event, evidence.sequence, evidence.line)">
      <bdi>{{ evidence.path }}</bdi> · {{ messages.nativeExecution.reviewLine(evidence.line) }}
    </button>
    <button v-if="path" type="button" class="button quiet open-path" :title="path" @click="preview(path)">
      {{ messages.nativeExecution.open }}
    </button>
    <NativeToolOutput
      v-for="each in outputs"
      :key="each.part"
      v-bind="each.props"
      :copied="copiedPart(each.part)"
      @copy="copy(each.part, $event)"
    />
  </details>
  <NativeActivityNotice v-else v-bind="$attrs" :notice="notice" :quiet="quiet" />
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
</style>
