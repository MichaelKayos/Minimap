<script setup lang="ts">
import { computed, ref } from 'vue'
import { type InboxMessage } from '../../../../shared/agent-inbox/model'
import type { JobAction, JobSummary, JobResult } from '../../../../shared/agent-inbox/jobs'
import { useMessages } from '../../composables/use-i18n'
import { useInboxStore } from '../../stores/inbox'
import InboxJobTarget from './InboxJobTarget.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InboxJobContinuation from './InboxJobContinuation.vue'

const props = defineProps<{
  job: JobSummary
  message: InboxMessage
  title: string
  from: string
  to: string
  archived: boolean
}>()
const emit = defineEmits<{
  changed: [job: JobSummary]
  open: [threadId: string, messageId: string]
  close: []
  refresh: []
}>()
const store = useInboxStore()
const t = useMessages()
const words = computed(() => t.value.inboxJobs)
const resolution = computed(() => props.job.state === 'uncertain')
type Choice = Exclude<JobAction['kind'], 'resolve'> | 'again'
const choices = computed<Partial<Record<Choice, string>>>(() => {
  const { again, action } = words.value
  if (props.job.state !== 'failed') return action
  return { again, complete: action.complete, reassign: action.reassign }
})
const kind = ref<Choice>(props.job.state === 'failed' ? 'again' : 'complete')
const reassign = computed(() => !resolution.value && kind.value === 'reassign')
const requiresConfirmation = computed(() => resolution.value || reassign.value)
const confirmation = computed(() => (resolution.value ? words.value.confirmEnd : words.value.confirm))
const target = ref('')
const note = ref('')
const confirmed = ref(false)
const error = ref<Extract<JobResult, { reason: string }>['reason']>()
const busy = ref(false)
const revision = props.job.revision
const pending = computed(() =>
  !resolution.value &&
  props.job.decision &&
  props.job.decision.action.kind !== 'resolve' &&
  !props.job.decision.notificationId
    ? props.job.decision
    : undefined
)
const editable = computed(
  () =>
    resolution.value ||
    (!props.archived && ['queued', 'declined', 'blocked', 'question', 'failed'].includes(props.job.state))
)
const valid = computed(() => {
  if (pending.value) return true
  if (!note.value.trim()) return false
  if (resolution.value) return confirmed.value
  return kind.value !== 'reassign' || (!!target.value && confirmed.value)
})
function jump() {
  const decision = props.job.decision
  if (decision?.replacementThread && decision.replacementId)
    emit('open', decision.replacementThread, decision.replacementId)
}
const decisionLabel = computed(() => {
  const decision = props.job.decision
  return decision ? words.value.outcome[decision.action.kind] + ' · ' + decision.action.note : undefined
})
const submitLabel = computed(() => {
  if (pending.value) return words.value.retry
  return resolution.value ? words.value.resolve : words.value.apply
})
const canApply = computed(() => editable.value && valid.value && !busy.value)
const errors = computed(() => (error.value ? words.value.error[error.value] : undefined))
const replacement = computed(() => props.job.decision?.replacementId)
function actionForJob(): JobAction {
  if (resolution.value) return { kind: 'resolve', confirmed: true, note: note.value }
  if (pending.value) return pending.value.action
  if (kind.value === 'again')
    return { kind: 'reassign', target: props.job.recipient, note: note.value, confirmed: true }
  return kind.value === 'reassign'
    ? { kind: kind.value, target: target.value, note: note.value, confirmed: true }
    : { kind: kind.value, note: note.value }
}
async function apply() {
  if (!canApply.value) return
  const action = actionForJob()
  busy.value = true
  const command = { deliveryId: props.job.deliveryId, revision: pending.value?.revision ?? revision, action }
  const result = await store.changeJob(command)
  busy.value = false
  if ('reason' in result) {
    error.value = result.reason
    emit('refresh')
  } else emit('changed', result.value)
}
</script>
<template>
  <ModalDialog
    class="modal-dialog job-dialog"
    :busy="busy"
    aria-labelledby="job-title"
    return-focus
    @close="emit('close')"
  >
    <header>
      <h1 id="job-title">{{ title }}</h1>
      <span>{{ words.state[job.state] }}</span>
    </header>
    <div class="body">
      <div>{{ from }} → {{ to }}</div>
      <p>{{ message.body }}</p>
      <InboxJobContinuation :job="job" :message="message" @open="emit('open', job.threadId, $event)" />
      <p v-if="decisionLabel">{{ decisionLabel }}</p>
      <button class="button quiet" data-origin @click="emit('open', job.threadId, job.messageId)">
        {{ words.origin }}
      </button>
      <button v-if="replacement" class="button quiet" @click="jump">{{ words.next }}</button>
      <p v-if="pending" role="status">{{ words.pending }}</p>
      <fieldset v-else-if="editable" :disabled="busy">
        <label v-if="!resolution"
          >{{ words.title }}
          <select class="inbox-select" v-model="kind">
            <option v-for="(label, id) in choices" :key="id" :value="id">{{ label }}</option>
          </select>
        </label>
        <InboxJobTarget v-if="reassign" v-model="target" :message="message" />
        <label v-if="requiresConfirmation" class="confirm"
          ><input type="checkbox" v-model="confirmed" />{{ confirmation }}</label
        >
        <label
          >{{ words.note }}<textarea class="inbox-select" v-model="note" rows="3" maxlength="4000" required />
        </label>
      </fieldset>
      <p v-if="errors" role="alert">{{ errors }}</p>
    </div>
    <footer>
      <button class="button" :disabled="busy" @click="emit('close')">{{ words.close }}</button>
      <button v-if="editable" class="button primary" :disabled="!canApply" data-apply @click="apply">
        {{ submitLabel }}
      </button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.job-dialog {
  width: min(540px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  padding: 0;
}
.job-dialog[open] {
  display: flex;
  flex-direction: column;
}
header,
footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  flex-wrap: wrap;
}
footer {
  justify-content: flex-end;
}
h1 {
  font-size: var(--text-l);
  margin: 0;
  overflow-wrap: anywhere;
}
.body {
  padding: 18px 20px;
  overflow: auto;
  background: var(--base);
  border-block: 1px solid var(--line);
  overflow-wrap: anywhere;
}
p {
  white-space: pre-wrap;
  max-height: 180px;
  overflow: auto;
}
fieldset {
  display: grid;
  gap: 12px;
  border: 0;
  border-top: 1px solid var(--line);
  margin: 12px 0 0;
  padding: 16px 0 0;
  min-width: 0;
}
label {
  display: grid;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-m);
}
.confirm {
  display: flex;
  align-items: center;
}
.inbox-select {
  min-width: 0;
  padding-inline-start: 10px;
}
[role='alert'] {
  color: var(--red);
}
</style>
