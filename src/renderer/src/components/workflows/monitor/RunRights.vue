<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { complete, type CalledKeys } from '../../../workflows/called-grants'
import type { CalledWorkflow } from '../../../../../shared/contract/workflow-runs'
import type { WorkflowDefinition } from '../../../../../shared/workflows/model'
import CalledPermissions from './CalledPermissions.vue'
import RunPermissions from './RunPermissions.vue'

/** Die Rechte eines Laufs mit denen der aufgerufenen Workflows, zusammen oder einzeln wählbar (workflows/81). */
const props = defineProps<{ definition: WorkflowDefinition; taskId?: string | undefined; calls: CalledWorkflow[] }>()
const checked = defineModel<string[]>('checked', { required: true })
const called = defineModel<CalledKeys>('called', { required: true })
const store = useWorkflowRunsStore()
const t = useMessages()
const own = computed(() =>
  (store.plan?.permissions ?? []).filter((p) => !props.taskId || p.nodeIds.includes(props.taskId)).map((p) => p.key)
)
const open = computed(() => props.calls.filter((item) => !item.granted))
const total = computed(() => own.value.length + open.value.reduce((sum, { plan }) => sum + plan.permissions.length, 0))
const chosen = computed(() => {
  const picked = open.value.map(({ plan }) => plan.permissions.filter((p) => called.value[plan.file]?.includes(p.key)))
  return own.value.filter((key) => checked.value.includes(key)).length + picked.flat().length
})
const all = computed(
  () =>
    own.value.every((key) => checked.value.includes(key)) && open.value.every((item) => complete(item, called.value))
)
function toggle(event: Event) {
  const on = event.target instanceof HTMLInputElement && event.target.checked
  checked.value = on ? [...own.value] : []
  called.value = Object.fromEntries(
    open.value.map(({ plan }) => [plan.file, on ? plan.permissions.map((p) => p.key) : []])
  )
}
</script>
<template>
  <label v-if="total > 1" class="check-toggle" data-action="all-rights">
    <input type="checkbox" :checked="all" :indeterminate="!all && chosen > 0" @change="toggle" />
    <strong>{{ t.workflows.monitor.allRights }}</strong>
    <span class="hint">{{ chosen }} / {{ total }}</span>
  </label>
  <RunPermissions v-model="checked" :definition="definition" :task-id="taskId" />
  <CalledPermissions v-model="called" :calls="calls" />
</template>
