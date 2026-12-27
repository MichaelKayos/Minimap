<script setup lang="ts">
import { computed, ref, watch, reactive } from 'vue'
import type { WorkflowRun } from '../../../../../shared/workflows/journal'
import {
  type DecisionReceipt,
  decisionFields,
  readDecision,
  readDecisionId,
  revisionChoices,
  MAX_EVIDENCE
} from '../../../../../shared/workflows/decision'
import type { WorkflowField } from '../../../../../shared/workflows/settings'
import { useMessages } from '../../../composables/use-i18n'
import { useProposedValues } from '../../../composables/use-proposed-values'
import { setting, exampleValue } from '../../../workflows/forms'

const props = defineProps<{ run: WorkflowRun; invocationId: number; questionId: string; busy?: boolean }>()
const emit = defineEmits<{ answer: [input: { answer: string }, settle: (receipt: DecisionReceipt) => void] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.decision)
const state = computed(() => props.run.checkpoints.at(-1)?.state)
const id = computed(() => readDecisionId(props.questionId))
const node = computed(() => {
  const open = state.value?.pending.find(
    (p) => p.invocationId === props.invocationId && p.status === 'waiting' && p.questionId === props.questionId
  )
  if (
    !open ||
    id.value?.runId !== props.run.runId ||
    id.value.revision !== open.revision ||
    id.value.nodeId !== open.nodeId
  )
    return undefined
  return props.run.definition.nodes.find((n) => n.id === open.nodeId)
})
const fields = computed(() => (node.value ? decisionFields(node.value) : undefined))
const targets = computed(() => (node.value ? revisionChoices(props.run, node.value) : []))
const values = reactive(new Map<string, string>())
const evidence = ref('')
const choice = ref('')
const targetId = ref('')
const { isProposed, forget } = useProposedValues(
  () => ({ node: node.value, sessionId: id.value?.sessionId, wanted: choice.value === 'accept' }),
  values
)
const receipt = ref<DecisionReceipt | 'pending'>('refused')
const buttonLabel = computed(() => (receipt.value === 'refused' ? labels.value.submit : labels.value[receipt.value]))
const artifact = computed(() => setting(node.value?.settings, 'artifact') || labels.value.none)
const reason = computed(
  () => setting(node.value?.settings, 'reason') || setting(node.value?.settings, 'prompt') || labels.value.defaultReason
)
const impact = computed(() => setting(node.value?.settings, 'impact') || labels.value.defaultImpact)
const rows = computed(() => (choice.value === 'accept' ? fields.value : []))
const disabled = computed(() => !answer.value || props.busy || receipt.value !== 'refused')
function caption({ name, type }: WorkflowField) {
  const parts = [name, t.value.workflows.canvas.fields.types[type]]
  return (isProposed(name) ? [...parts, labels.value.proposed] : parts).join(' · ')
}
const title = computed(() => node.value?.name || (node.value ? t.value.workflows.canvas.kinds[node.value.kind] : ''))
const targetsNamed = computed(() => targets.value.map((target) => ({ id: target.id, name: target.name || target.id })))
const answer = computed(() => {
  if (!node.value || !choice.value || !evidence.value.trim()) return undefined
  const result: Record<string, string | number | boolean> = {}
  for (const field of fields.value ?? []) {
    const raw = values.get(field.name)
    if (!raw) continue
    const value = exampleValue(field.type, raw)
    if (value === undefined && choice.value === 'accept') return undefined
    if (value !== undefined) result[field.name] = value
  }
  const raw = JSON.stringify({
    questionId: props.questionId,
    choice: choice.value,
    targetId: choice.value === 'revise' ? targetId.value : undefined,
    evidence: evidence.value.trim(),
    values: choice.value === 'accept' ? result : {}
  })
  return readDecision(props.run, node.value, props.questionId, raw) ? raw : undefined
})
watch([() => props.questionId, () => props.invocationId], () => {
  receipt.value = 'refused'
  values.clear()
  forget()
  evidence.value = ''
  choice.value = ''
  targetId.value = ''
})
function submit() {
  if (!answer.value || props.busy || receipt.value !== 'refused') return
  receipt.value = 'pending'
  const { questionId, invocationId } = props
  emit('answer', { answer: answer.value }, (next) => {
    if (props.questionId === questionId && props.invocationId === invocationId) receipt.value = next
  })
}
</script>
<template>
  <form v-if="node" class="form-dialog decision" @submit.prevent="submit">
    <strong>{{ labels.title }} · {{ title }}</strong>
    <dl>
      <template v-if="id?.sessionId"
        ><dt>{{ labels.session }}</dt>
        <dd>{{ id.sessionId }}</dd></template
      >
      <dt>{{ labels.artifact }}</dt>
      <dd>{{ artifact }}</dd>
      <dt>{{ labels.reason }}</dt>
      <dd>{{ reason }}</dd>
      <dt>{{ labels.impact }}</dt>
      <dd>{{ impact }}</dd>
    </dl>
    <label class="field"
      ><span class="caption">{{ labels.choice }}</span>
      <select data-decision="approve" v-model="choice" required name="choice">
        <option value="">{{ labels.choose }}</option>
        <option value="accept">{{ labels.accept }}</option>
        <option value="reject">{{ labels.reject }}</option>
        <option v-if="targets.length" value="revise">{{ labels.revise }}</option>
      </select>
    </label>
    <label class="field" v-if="choice === 'revise'"
      ><span class="caption">{{ labels.targets }}</span>
      <select v-model="targetId" name="target" required>
        <option value="">{{ labels.choose }}</option>
        <option v-for="target in targetsNamed" :key="target.id" :value="target.id">{{ target.name }}</option>
      </select>
    </label>

    <label v-for="field in rows" :key="field.name" class="field"
      ><span class="caption">{{ caption(field) }}</span>
      <input
        :required="field.required"
        :value="values.get(field.name)"
        @input="values.set(field.name, ($event.target as HTMLInputElement).value)"
      />
    </label>
    <label class="field"
      ><span class="caption">{{ labels.evidence }}</span
      ><textarea data-decision="evidence" rows="3" v-model="evidence" :maxlength="MAX_EVIDENCE" required />
    </label>
    <button data-decision="submit" type="submit" class="button primary" :disabled="disabled">
      {{ buttonLabel }}
    </button>
  </form>
  <p v-else role="status">{{ labels.stale }}</p>
</template>
<style scoped>
.decision {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  overflow-wrap: anywhere;
}
dl,
dd {
  margin: 0;
}
dt {
  color: var(--muted);
  font-size: var(--text-s);
  margin-top: 6px;
}
dd {
  white-space: pre-wrap;
}
</style>
