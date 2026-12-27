<script setup lang="ts">
import { computed } from 'vue'
import type { WorkflowDefinition } from '../../../../../shared/workflows/model'
import { applySettings } from '../../../workflows/forms'
import { useMessages } from '../../../composables/use-i18n'
import WorkflowHandoff from './WorkflowHandoff.vue'
import TriggerEditor from '../triggers/TriggerEditor.vue'
import WorkflowFields from './WorkflowFields.vue'
import WorkflowExecution from './WorkflowExecution.vue'
import WorkflowTask from './WorkflowTask.vue'

const props = defineProps<{ doc: WorkflowDefinition; selectedId: string | undefined; editable: boolean }>()
const emit = defineEmits<{ change: [doc: WorkflowDefinition] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.fields)
const node = computed(() => props.doc.nodes.find((n) => n.id === props.selectedId))
const definition = computed(() => !props.selectedId || node.value?.kind === 'start')
const task = computed(() =>
  node.value && ['agent', 'prompt', 'human', 'service', 'call'].includes(node.value.kind) ? node.value : undefined
)

function trigger(next: unknown) {
  if (props.editable && node.value?.kind === 'start')
    emit('change', applySettings(props.doc, node.value.id, { trigger: next }))
}
function configureWait(wait: unknown) {
  const completion = task.value?.settings?.['completion']
  patch(wait && completion === undefined ? { wait, completion: 'result' } : { wait })
}
function patch(settings: Record<string, unknown>) {
  if (!props.editable) return
  const id = definition.value ? props.doc.id : props.selectedId
  if (id) emit('change', applySettings(props.doc, id, settings))
}
function reference(key: 'agentId' | 'calledWorkflowId' | 'calledVersion', value: string) {
  if (!props.editable) return
  const nodes = props.doc.nodes.map((n) => (n.id === props.selectedId ? { ...n, [key]: value.trim() || undefined } : n))
  emit('change', { ...props.doc, nodes })
}
</script>
<template>
  <fieldset v-if="definition || task" class="workflow-fields" :disabled="!editable">
    <TriggerEditor
      v-if="node?.kind === 'start' && !node.parentId"
      :value="node.settings?.['trigger']"
      :settings="doc.settings"
      @change="trigger"
    />
    <TriggerEditor v-if="task?.kind === 'human'" wait :value="task.settings?.['wait']" @change="configureWait" />
    <template v-if="definition">
      <WorkflowFields
        v-for="key in ['startFields', 'variables'] as const"
        :key="key"
        :label="labels[key]"
        :value="doc.settings?.[key]"
        @change="patch({ [key]: $event })"
      />
      <WorkflowExecution :doc="doc" @patch="patch" />
    </template>
    <WorkflowTask
      v-else-if="task"
      :key="task.id"
      :doc="doc"
      :node="task"
      :editable="editable"
      @patch="patch"
      @reference="reference"
    />
  </fieldset>
  <WorkflowHandoff v-if="node?.kind === 'prompt'" :node="node" :doc="doc" />
</template>
<style scoped>
.workflow-fields {
  min-width: 0;
  border: 0;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  overflow-wrap: anywhere;
}
.workflow-fields :deep(summary) {
  cursor: pointer;
  font-weight: 600;
  padding-block: 6px;
}
.workflow-fields :deep(input),
.workflow-fields :deep(select) {
  min-width: 0;
  max-width: 100%;
}
</style>
