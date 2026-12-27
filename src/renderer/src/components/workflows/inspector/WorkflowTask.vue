<script setup lang="ts">
import { computed, useId } from 'vue'
import * as v from 'valibot'
import type { WorkflowDefinition, WorkflowNode } from '../../../../../shared/workflows/model'
import { taskSettingsSchema } from '../../../../../shared/workflows/settings'
import { useMessages } from '../../../composables/use-i18n'
import { useAgentProfiles } from '../../../composables/use-agent-defaults'
import { fieldSources } from '../../../workflows/forms'
import WorkflowService from './WorkflowService.vue'
import WorkflowPrompt from './WorkflowPrompt.vue'
import WorkflowExecution from './WorkflowExecution.vue'
import WorkflowFields from './WorkflowFields.vue'

const props = defineProps<{ node: WorkflowNode; doc: WorkflowDefinition; editable: boolean }>()
const emit = defineEmits<{
  patch: [settings: Record<string, unknown>]
  reference: [key: 'agentId' | 'calledWorkflowId' | 'calledVersion', value: string]
}>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.fields)
const sources = computed(() => fieldSources(props.doc, props.node.id))
const agentProfiles = useAgentProfiles()
const profiles = useId()
const valid = computed(() => v.is(taskSettingsSchema, props.node.settings ?? {}))
const known = computed(() => {
  const n = props.node
  return n.kind === 'agent' && agentProfiles.value.some((profile) => 'agent:' + profile.id === n.agentId)
})
</script>
<template>
  <strong>{{ t.workflows.canvas.kinds[node.kind] }}</strong>
  <p v-if="node.kind === 'prompt'" class="hint">{{ labels.interactive }}</p>
  <template v-if="node.kind === 'agent'">
    <p class="hint">{{ labels.managed }}</p>
    <label class="field"
      ><span class="caption">{{ labels.agent }}</span>
      <input
        name="agentId"
        :list="profiles"
        :value="node.agentId"
        @change="emit('reference', 'agentId', ($event.target as HTMLInputElement).value)"
      />
    </label>
    <datalist :id="profiles">
      <option v-for="profile in agentProfiles" :key="profile.id" :value="'agent:' + profile.id">
        {{ profile.name }}
      </option>
    </datalist>
    <p v-if="!known" class="hint">{{ labels.missingAgent }}</p>
  </template>
  <template v-if="node.kind === 'call'">
    <label class="field"
      ><span class="caption">{{ labels.calledWorkflow }}</span
      ><input
        :value="node.calledWorkflowId"
        @change="emit('reference', 'calledWorkflowId', ($event.target as HTMLInputElement).value)"
    /></label>
    <label class="field"
      ><span class="caption">{{ labels.version }}</span
      ><input
        :value="node.calledVersion"
        @change="emit('reference', 'calledVersion', ($event.target as HTMLInputElement).value)"
    /></label>
  </template>
  <WorkflowService v-else-if="node.kind === 'service'" :node="node" :doc="doc" @patch="emit('patch', $event)" />
  <WorkflowPrompt v-else :doc="doc" :node="node" :editable="editable" @patch="emit('patch', $event)" />
  <WorkflowExecution :doc="doc" :node="node" @patch="emit('patch', $event)" />
  <WorkflowFields
    v-if="node.kind === 'human'"
    :label="labels.humanFields"
    :value="node.settings?.['humanFields']"
    @change="emit('patch', { humanFields: $event })"
  />
  <WorkflowFields
    :label="labels.inputs"
    :value="node.settings?.['inputs']"
    :sources="sources"
    @change="emit('patch', { inputs: $event })"
  />
  <WorkflowFields
    :label="labels.outputs"
    :value="node.settings?.['outputs']"
    @change="emit('patch', { outputs: $event })"
  />
  <p v-if="!valid" class="error" role="alert">{{ labels.invalidTask }}</p>
</template>
