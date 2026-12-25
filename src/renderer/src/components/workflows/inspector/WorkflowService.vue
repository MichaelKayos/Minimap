<script setup lang="ts">
import { computed } from 'vue'
import { serviceAction, serviceCompletion } from '../../../../../shared/workflows/service'
import { useWorkflowServiceFields, type ServiceFieldProps } from '../../../composables/use-workflow-service-fields'
import { setting } from '../../../workflows/forms'
import WorkflowServiceOptions from './WorkflowServiceOptions.vue'
import WorkflowExternal from './WorkflowExternal.vue'
import WorkflowGitFields from './WorkflowGitFields.vue'
import WorkflowDecisionRow from './WorkflowDecisionRow.vue'
import WorkflowServicePreview from './WorkflowServicePreview.vue'

const props = defineProps<ServiceFieldProps>()
const emit = defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const { t, labels, raw } = useWorkflowServiceFields(props)
const kinds = ['command', 'script', 'file', 'ticket', 'message', 'workflow', 'git', 'http'] as const
const kind = computed(() => setting(raw.value, 'kind'))
const shell = computed(() => ['command', 'script'].includes(kind.value))
const content = computed(() => ['file', 'ticket', 'message'].includes(kind.value))
const action = computed(() => serviceAction(props.node))
const warning = computed(() => {
  if (!action.value) return labels.value.action
  return serviceCompletion(props.node, action.value) ? '' : labels.value.completion
})
const hint = computed(() => {
  if (shell.value) return labels.value.shellHint
  if (kind.value === 'ticket' || kind.value === 'file') return labels.value.writeHint
  return labels.value.routeHint
})
function update(key: string, value: string) {
  const next = { ...raw.value }
  if (!value && key === 'cwd') delete next[key]
  else next[key] = value
  emit('patch', { action: next })
}
function choose(next: string) {
  if (next === kind.value) return
  if (next === 'http')
    return emit('patch', {
      action: { kind: 'http', mode: 'request', method: 'GET', body: '', target: '', timeoutMs: 30000 },
      secretRefs: undefined
    })
  if (next === 'git') return emit('patch', { action: { kind: 'git', target: 'compare:' }, secretRefs: undefined })
  const action = {
    kind: next,
    target: '',
    timeoutMs: 60000,
    ...(['file', 'ticket', 'message'].includes(next) && { text: '' })
  }
  emit('patch', { action, secretRefs: undefined })
}
</script>
<template>
  <label class="field"
    ><span class="caption">{{ labels.kind }}</span>
    <select name="service-kind" :value="kind" @change="choose(($event.target as HTMLSelectElement).value)">
      <option value="" disabled>{{ t.workflows.canvas.none }}</option>
      <option v-for="choice in kinds" :key="choice" :value="choice">{{ labels[choice] }}</option>
    </select>
  </label>
  <WorkflowGitFields v-if="kind === 'git'" :action="raw" @change="emit('patch', { action: $event })" />
  <WorkflowExternal v-else-if="kind === 'http'" :node="node" :doc="doc" @patch="emit('patch', $event)" />
  <template v-else-if="kind">
    <label class="field"
      ><span class="caption">{{ labels.target }}</span>
      <input
        name="service-target"
        :value="setting(raw, 'target')"
        @change="update('target', ($event.target as HTMLInputElement).value)"
      />
    </label>
    <p class="hint">{{ hint }}</p>
    <label v-if="shell" class="field"
      ><span class="caption">{{ labels.cwd }}</span>
      <input :value="setting(raw, 'cwd')" @change="update('cwd', ($event.target as HTMLInputElement).value)" />
    </label>
    <WorkflowDecisionRow v-if="kind === 'file'" :node="node" :doc="doc" @change="emit('patch', { action: $event })" />
    <label v-if="content" class="field"
      ><span class="caption">{{ raw['decision'] ? labels.row : labels.text }}</span>
      <textarea
        rows="3"
        :value="setting(raw, 'text')"
        @change="update('text', ($event.target as HTMLTextAreaElement).value)"
      />
    </label>
    <WorkflowServiceOptions :node="node" :doc="doc" @patch="emit('patch', $event)" />
    <p v-if="warning" class="error" role="status">{{ warning }}</p>
    <WorkflowServicePreview :node="node" />
  </template>
</template>
