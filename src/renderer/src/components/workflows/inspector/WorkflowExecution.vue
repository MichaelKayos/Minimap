<script setup lang="ts">
import { sessionTargetName } from '../../../../../shared/workflows/effects'
import { workflowIsolation } from '../../../../../shared/workflows/git'
import { computed } from 'vue'
import type { WorkflowDefinition, WorkflowNode } from '../../../../../shared/workflows/model'
import { setting, completions, completionRules } from '../../../workflows/forms'
import { useMessages } from '../../../composables/use-i18n'
import { useAgentProfiles } from '../../../composables/use-agent-defaults'
import WorkflowRoutes from './WorkflowRoutes.vue'
import WorkflowSession from './WorkflowSession.vue'
const props = defineProps<{ doc: WorkflowDefinition; node?: WorkflowNode }>()
const emit = defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const agentProfiles = useAgentProfiles()
const modelVisible = computed(() => !props.node || ['agent', 'prompt'].includes(props.node.kind))
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.fields)
const profile = computed(() => {
  const n = props.node
  if (n?.kind !== 'agent') return undefined
  return agentProfiles.value.find((p) => 'agent:' + p.id === n.agentId)
})
const config = computed(() => (props.node ? props.node.settings : props.doc.settings))
const options = {
  session: ['new', 'previous', 'named', 'selected'],
  rights: ['read-only', 'edit', 'full'],
  isolation: ['worktree', 'workspace'],
  effort: ['low', 'medium', 'high']
} as const
const visible = computed(() => {
  const kind = props.node?.kind
  if (kind === 'prompt' || !kind) return ['session', 'effort', 'rights', 'isolation'] as const
  if (kind === 'agent') return ['effort', 'rights', 'isolation'] as const
  return ['rights', 'isolation'] as const
})
const defaults = computed(() => ({
  model: profile.value?.model ?? '',
  effort: profile.value?.effort ?? '',
  rights: profile.value?.capabilityProfile ?? 'read-only',
  session: 'new',
  isolation: 'worktree'
}))
function inherited(key: keyof typeof defaults.value) {
  if (key === 'isolation' && props.node) return workflowIsolation(props.doc, { ...props.node, settings: undefined })
  return (props.node && setting(props.doc.settings, key)) || defaults.value[key]
}
function caption(key: keyof typeof options) {
  const raw = inherited(key)
  const choice = options[key].find((c) => c === raw)
  return choice ? labels.value.choices[choice] : raw || labels.value.default
}
const session = computed(() => setting(config.value, 'session') || inherited('session'))
const targetName = computed(
  () =>
    sessionTargetName(
      session.value,
      setting(config.value, 'sessionName'),
      setting(props.doc.settings, 'session'),
      setting(props.doc.settings, 'sessionName')
    ) ?? ''
)
function update(key: string, value: string) {
  const patch: Record<string, unknown> = { [key]: value || undefined }
  if (key === 'session') patch['sessionName'] = undefined
  emit('patch', patch)
}
const rules = computed(() => completionRules(config.value?.['completion']))
function toggle(rule: (typeof completions)[number]) {
  const next = new Set(rules.value)
  if (next.has(rule)) next.delete(rule)
  else next.add(rule)
  const values = [...next]
  emit('patch', { completion: values.length > 1 ? values : values[0] })
}
</script>
<template>
  <details>
    <summary>{{ labels.configuration }}</summary>
    <div class="stack">
      <template v-if="modelVisible">
        <label class="field"
          ><span class="caption"
            >{{ labels.model }} · {{ setting(config, 'model') ? labels.local : labels.inherit }}</span
          >
          <input
            :value="setting(config, 'model')"
            :placeholder="inherited('model') || labels.default"
            @change="update('model', ($event.target as HTMLInputElement).value.trim())"
          />
        </label>
      </template>
      <label v-for="key in visible" :key="key" class="field">
        <span class="caption">{{ labels[key] }} · {{ setting(config, key) ? labels.local : labels.inherit }}</span>
        <select
          :name="key"
          :value="setting(config, key)"
          @change="update(key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">{{ labels.inherit }} · {{ caption(key) }}</option>
          <option v-for="value in options[key]" :key="value" :value="value">{{ labels.choices[value] }}</option>
        </select>
      </label>
      <WorkflowSession
        v-if="!node || node.kind === 'prompt'"
        :session="session"
        :name="targetName"
        :inherited="!!node && !setting(config, 'sessionName')"
        @change="update('sessionName', $event)"
      />
      <template v-if="node">
        <strong>{{ labels.completion }}</strong>
        <label class="check-toggle" v-for="rule in completions" :key="rule">
          <input type="checkbox" :value="rule" :checked="rules.includes(rule)" @change="toggle(rule)" />{{
            labels.rules[rule]
          }}
        </label>
      </template>
    </div>
  </details>
  <WorkflowRoutes :doc="doc" :node="node" @patch="emit('patch', $event)" />
</template>
<style scoped>
.stack {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  margin-block: 8px;
}
</style>
