<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { useViewStore } from '../../../stores/view'
import { exampleValue, readRows } from '../../../workflows/forms'
import { grantsOf, missingCalls } from '../../../workflows/called-grants'
import type { WorkflowDefinition, WorkflowNode } from '../../../../../shared/workflows/model'
import type { EngineValues } from '../../../../../shared/workflows/engine'
import RunRights from './RunRights.vue'
import ModalDialog from '../../ui/ModalDialog.vue'

const props = defineProps<{
  definition: WorkflowDefinition
  file: string
  disabled: boolean
  task?: WorkflowNode | undefined
}>()
const emit = defineEmits<{ close: [] }>()
const store = useWorkflowRunsStore()
const view = useViewStore()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor)
const heading = computed(() => (props.task ? t.value.workflows.evidence.testStart : l.value.start))
const confirmation = computed(() => (props.task ? t.value.workflows.evidence.confirm : l.value.approve))
const checked = ref<string[]>([])
const called = ref<Record<string, string[]>>({})
const calls = computed(() => (props.task ? [] : store.calls))
const raw = ref<Record<string, string | number>>({})
const fields = computed(() =>
  (readRows(props.task ? props.task.settings?.['inputs'] : props.definition.settings?.['startFields']) ?? []).filter(
    (f) => !f['secret'] && !f['sensitive'] && !f['secretRef']
  )
)
const permissionList = computed(() =>
  (store.plan?.permissions ?? []).filter((p) => !props.task || p.nodeIds.includes(props.task.id))
)
const missing = computed(
  () =>
    (!!props.task && !permissionList.value.length) ||
    permissionList.value.some((p) => !checked.value.includes(p.key)) ||
    missingCalls(calls.value, called.value)
)
const blocked = computed(
  () => props.disabled || !store.plan || store.plan.file !== props.file || missing.value || store.busy
)
function booleanCaption(value: unknown) {
  if (typeof value !== 'boolean') return t.value.workflows.canvas.none
  return value ? l.value.yes : l.value.no
}
async function start() {
  if (!store.plan || blocked.value) return
  const values: EngineValues = {}
  for (const row of fields.value) {
    const text = String(raw.value[row.name] ?? '')
    if (!text.trim()) continue
    const parsed = exampleValue(row.type, text)
    if (parsed === undefined) {
      store.problem = 'inputs'
      return
    }
    const field = props.task ? (row.binding ?? row.name) : 'start.' + row.name
    values[field] = parsed
  }
  const run = { plan: store.plan, keys: [...checked.value], calls: grantsOf(calls.value, called.value), values }
  const id = props.task
    ? await store.testService({ run, nodeId: props.task.id, confirmed: true })
    : await store.change(run)
  if (id) {
    emit('close')
    await view.navigate({ type: 'workflows', run: id })
  }
}
onMounted(() => {
  if (props.definition.version) void store.preview(props.definition.id, props.definition.version, props.file)
})
</script>
<template>
  <ModalDialog
    class="modal-dialog form-dialog run-start"
    aria-labelledby="run-title"
    :busy="store.busy"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading"><h1 id="run-title">{{ heading }}</h1></header>
    <div class="body">
      <strong>{{ definition.name }} · {{ l.source }} {{ definition.version }}</strong>
      <p v-if="task" class="notice">{{ task.name || task.id }} · {{ t.workflows.evidence.warning }}</p>
      <label v-for="field in fields" :key="field.name" class="field"
        ><span class="caption">{{ field.name }}{{ field.required ? ' *' : '' }}</span>
        <select v-if="field.type === 'boolean'" v-model="raw[field.name]">
          <option value="">{{ booleanCaption(field['default']) }}</option>
          <option value="true">{{ l.yes }}</option>
          <option value="false">{{ l.no }}</option>
        </select>
        <input
          v-else
          v-model="raw[field.name]"
          :placeholder="String(field['default'] ?? '')"
          :type="field.type === 'number' ? 'number' : 'text'"
        />
      </label>
      <RunRights
        v-model:checked="checked"
        v-model:called="called"
        :definition="definition"
        :task-id="task?.id"
        :calls="calls"
      />
      <p v-if="store.problem" role="alert">{{ l.errors[store.problem] }}</p>
    </div>
    <footer>
      <button class="button" type="button" :disabled="store.busy" @click="emit('close')">{{ l.close }}</button
      ><button type="button" class="button primary" :disabled="blocked" @click="start">
        {{ confirmation }}
      </button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.run-start {
  width: min(560px, calc(100vw - 32px));
}
.run-start[open] {
  display: flex;
  flex-direction: column;
}
.body,
footer {
  display: flex;
  gap: 12px;
  padding: 14px;
  min-width: 0;
}
.body {
  flex-direction: column;
  overflow-wrap: anywhere;
}
.body {
  overflow: auto;
}
footer {
  justify-content: flex-end;
  border-top: 1px solid var(--line);
}
</style>
