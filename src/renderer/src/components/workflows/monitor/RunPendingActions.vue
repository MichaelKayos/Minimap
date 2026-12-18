<script setup lang="ts">
import { computed } from 'vue'
import { externalRequest } from '../../../../../shared/workflows/external'
import WorkflowOutgoing from '../WorkflowOutgoing.vue'
import type { WorkflowNode } from '../../../../../shared/workflows/model'
import type { WorkflowCheckpoint } from '../../../../../shared/workflows/journal'
import type { RunControl } from '../../../../../shared/contract/workflow-runs'
import { gitQuestion } from '../../../../../shared/workflows/git'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { useMessages } from '../../../composables/use-i18n'
import RunGitQuestion from './RunGitQuestion.vue'
const props = defineProps<{
  node?: WorkflowNode | undefined
  pending: WorkflowCheckpoint['state']['pending'][number]
  ended: boolean
  source: { runId: string; sequence: number }
}>()
defineEmits<{ ask: [input: RunControl] }>()
const store = useWorkflowRunsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor)
const reference = computed(() => ({ ...props.source, invocationId: props.pending.invocationId }))
const reconcile = computed(
  () => props.pending.status === 'unknown' || (props.ended && ['running', 'waiting'].includes(props.pending.status))
)
const retry = computed(() => !props.ended && ['failed', 'rejected'].includes(props.pending.status))
const git = computed(() => gitQuestion(props.pending.questionId))
const external = computed(() => !!props.node && !!externalRequest(props.node))
const question = computed(
  () =>
    !props.ended &&
    props.pending.status === 'waiting' &&
    (external.value || git.value || props.pending.questionId === 'confirm-compensation:' + props.pending.nodeId)
)
const confirm = computed(() => {
  if (external.value) return t.value.workflows.service.confirmExternal
  return git.value?.blocked ? t.value.workflows.service.checkAgain : l.value.confirm
})
function answer(answer: string) {
  const questionId = props.pending.questionId
  if (questionId) void store.change({ ...reference.value, kind: 'answer', questionId, answer })
}
</script>
<template>
  <div v-if="reconcile" class="actions">
    <strong>{{ pending.nodeId }} · {{ l.reconcile }}</strong>
    <p v-if="external">{{ t.workflows.service.uncertain }}</p>
    <button
      v-for="outcome in ['completed', 'failed'] as const"
      :key="outcome"
      type="button"
      class="button"
      :disabled="store.busy"
      @click="$emit('ask', { ...reference, kind: 'reconcile', outcome })"
    >
      {{ outcome === 'completed' ? l.succeeded : l.failed }}
    </button>
  </div>
  <button
    v-else-if="retry"
    class="button"
    type="button"
    :disabled="store.busy"
    @click="$emit('ask', { ...reference, kind: 'retry' })"
  >
    {{ pending.nodeId }} · {{ l.retry }}
  </button>
  <div v-else-if="question">
    <WorkflowOutgoing v-if="external" :node="node" />
    <RunGitQuestion v-else-if="git" :question="git" />
    <strong v-else>{{ pending.nodeId }} · {{ l.compensate }}</strong>
    <div class="actions">
      <button type="button" class="button" :disabled="store.busy" @click="answer('reject')">{{ l.reject }}</button>
      <button type="button" class="button" :disabled="store.busy" @click="answer('confirm')">{{ confirm }}</button>
    </div>
  </div>
</template>
<style scoped>
.actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
