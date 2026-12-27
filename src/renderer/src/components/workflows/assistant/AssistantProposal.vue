<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { applySuggestion, type Suggestion } from '../../../../../shared/workflows/assistant'
import type { WorkflowHistory } from '../../../../../shared/workflows/edit'
import { validateWorkflow } from '../../../../../shared/workflows/validation'
import { workflowPreview } from '../../../../../shared/workflows/preview'
import { proposalSummary } from '../../../workflows/proposal-summary'
import WorkflowPreview from '../WorkflowPreview.vue'

const props = defineProps<{ history: WorkflowHistory; suggestion: Suggestion }>()
const emit = defineEmits<{ apply: [next: WorkflowHistory]; discard: [] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.canvas.assistant)
const candidate = computed(() => {
  const result = applySuggestion(props.history, props.suggestion)
  return 'reason' in result ? undefined : result
})
const preview = computed(() => candidate.value && workflowPreview(candidate.value.present))
const findings = computed(() => (candidate.value ? validateWorkflow(candidate.value.present).findings : []))
const change = computed(() => props.suggestion.change)
const target = computed(() => {
  const op = change.value
  const id = op.kind === 'task' ? op.after : op.id
  const doc = props.history.present
  const found = [...doc.nodes, ...doc.flows, ...doc.lanes].find((n) => n.id === id)
  return found?.name || id
})
const summary = computed(() => proposalSummary(change.value, t.value.workflows.canvas.kinds))
</script>
<template>
  <article class="proposal">
    <strong>{{ l.actions[change.kind] }} <span v-if="target">· {{ target }}</span></strong>
    <p>{{ summary }}</p>
    <WorkflowPreview v-if="preview" :preview="preview" />
    <p v-for="name in suggestion.unresolved" :key="name" role="status" class="error">{{ l.unknown }} · {{ name }}</p>
    <p v-if="!candidate && !suggestion.unresolved.length" class="hint">{{ l.invalid }}</p>
    <p v-for="issue in findings" :key="issue.elementId + issue.code" class="hint">
      {{ t.workflows.canvas.findings[issue.code] }} · {{ issue.elementId }}
    </p>
    <div class="buttons">
      <button class="button" type="button" data-review="discard" @click="emit('discard')">{{ l.discard }}</button>
      <button
        class="button primary"
        type="button"
        data-review="apply"
        :disabled="!candidate"
        @click="candidate && emit('apply', candidate)"
      >
        {{ l.apply }}
      </button>
    </div>
  </article>
</template>
<style scoped>
.proposal {
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  padding-block: 12px;
}
p {
  margin: 0;
  white-space: pre-wrap;
}
.buttons {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
