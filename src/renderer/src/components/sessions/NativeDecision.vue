<script setup lang="ts">
import { computed, ref, watch, useId, useTemplateRef } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { NativeReason } from '../../../../shared/sessions/native-values'
import { useOverlaysStore } from '../../stores/overlays'
import { useMessages } from '../../composables/use-i18n'
import { useNativeDecisions } from '../../stores/native-decisions'
import NativeQuestionInput from './NativeQuestionInput.vue'

const props = defineProps<{ snapshot: NativeSnapshot }>()
const store = useNativeDecisions()
const t = useMessages()
const active = computed(() => (props.snapshot.phase === 'active' ? props.snapshot : undefined))
const request = computed(() => active.value?.pending[0])
const binding = computed(() => JSON.stringify([active.value?.sessionId, active.value?.runId, request.value]))
const text = ref('')
const card = useTemplateRef('card')
const overlays = useOverlaysStore()
const expired = ref(false)
const sent = ref(false)
const failure = ref<NativeReason>()
const locked = computed(() => sent.value || expired.value)
const question = computed(() => request.value?.kind === 'question')
const command = computed(() => request.value?.kind === 'command')
const warningId = useId()
const description = computed(() => (command.value ? warningId : undefined))
const warning = computed(() => (command.value ? t.value.nativeOptions.shellWarning : t.value.nativeOptions.single))
const folder = computed(() => active.value?.config.cwd)
const primary = computed(() => {
  if (question.value) return { decision: 'reply' as const, disabled: locked.value || !text.value.trim() }
  if (command.value && !active.value?.config.shell) return undefined
  if (active.value?.config.profile === 'approval') return { decision: 'approve' as const, disabled: locked.value }
  return undefined
})
const details = computed(() => {
  const config = active.value?.config
  const labels = t.value.nativeOptions
  if (!config) return ''
  const approval = config.shell ? labels.askFirst : labels.fileApproval
  const profile = config.profile === 'approval' ? approval : labels.profiles[config.profile]
  return [config.model, config.effort, profile].filter(Boolean).join(' · ')
})
const status = computed(() => {
  if (expired.value) return t.value.nativeOptions.expired
  if (failure.value === 'missing-folder') return t.value.nativeChat.folderMissing
  if (failure.value === 'folder-busy') return t.value.nativeChat.occupied
  if (failure.value) return t.value.nativeDecision.failed
  return sent.value ? t.value.nativeDecision.waiting : ''
})
function ignoreRepeat(event: KeyboardEvent) {
  if (event.repeat) event.preventDefault()
}
watch(
  binding,
  (_now, before, onCleanup) => {
    if (before && !overlays.covered) card.value?.focus()
    const deadline = request.value?.deadline
    expired.value = deadline !== undefined && deadline <= Date.now()
    if (deadline !== undefined && !expired.value && deadline - Date.now() < 2147483647) {
      const timer = setTimeout(() => {
        expired.value = true
      }, deadline - Date.now())
      onCleanup(() => clearTimeout(timer))
    }
    sent.value = false
    failure.value = undefined
    text.value = ''
  },
  { immediate: true, flush: 'post' }
)
async function decide(decision: 'reply' | 'approve' | 'deny') {
  const state = active.value
  const item = request.value
  if (!state || !item || locked.value) return
  if (item.deadline !== undefined && item.deadline <= Date.now()) {
    expired.value = true
    return
  }
  const { sessionId, runId } = state
  const { requestId, actionId, subject } = item
  const target = { sessionId, runId, requestId, actionId, subject }
  sent.value = true
  failure.value = undefined
  const key = binding.value
  const result = await store.answer(
    decision === 'reply' ? { ...target, decision, text: text.value } : { ...target, decision }
  )
  if (key !== binding.value || !('reason' in result)) return
  rejected(decision, result.reason)
}
function rejected(decision: string, reason: NativeReason) {
  failure.value = reason
  // Nur eine vor dem Versand verweigerte Freigabe lässt eine weitere Entscheidung zu.
  if (decision === 'approve' && (reason === 'missing-folder' || reason === 'folder-busy')) sent.value = false
}
</script>

<template>
  <section
    v-if="request"
    :key="binding"
    ref="card"
    tabindex="-1"
    class="native-decision"
    :aria-label="t.nativeDecision[request.kind]"
  >
    <strong>{{ t.nativeDecision[request.kind] }}</strong>
    <div class="folder">{{ folder }}</div>
    <div>{{ details }}</div>
    <pre tabindex="0">{{ request.subject }}</pre>
    <template v-if="request.change">
      <strong>{{ t.nativeOptions.change[request.change.operation] }}</strong>
      <pre class="preview" tabindex="0">{{ request.change.preview }}</pre>
    </template>
    <span :id="warningId" v-show="!question">{{ warning }}</span>
    <NativeQuestionInput v-if="question" v-model="text" :choices="request.choices" :locked="locked" />
    <div class="actions" @keydown.enter.space.capture="ignoreRepeat">
      <span v-if="status" role="status">{{ status }}</span>
      <button class="button" type="button" :disabled="locked" @click="decide('deny')">
        {{ t.nativeDecision.deny }}
      </button>
      <button
        v-if="primary"
        type="button"
        class="button primary"
        :aria-describedby="description"
        :disabled="primary.disabled"
        @click="decide(primary.decision)"
      >
        {{ t.nativeDecision[primary.decision] }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.native-decision {
  display: grid;
  margin-bottom: 8px;
  min-width: 0;
  overflow-wrap: anywhere;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  padding: 12px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-m);
}
.folder,
pre {
  font: var(--text-m)/1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}
.folder {
  color: var(--muted);
}
pre {
  margin: 0;
  max-height: 12em;
  overflow: auto;
}
.actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px 8px;
  flex-wrap: wrap;
}
.actions span {
  margin-right: auto;
}
</style>
