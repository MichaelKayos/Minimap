<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import type { WorkflowDefinition } from '../../../../../shared/workflows/model'
import { serviceAction } from '../../../../../shared/workflows/service'
import { externalRequest } from '../../../../../shared/workflows/external'
import RunStartDialog from './RunStartDialog.vue'
const props = defineProps<{
  definition: WorkflowDefinition
  selectedId: string | undefined
  file: string
  disabled: boolean
  simulating: boolean
}>()
const t = useMessages()
const show = ref(false)
const task = computed(() => {
  if (!props.definition.version || props.simulating) return undefined
  const node = props.definition.nodes.find((n) => n.id === props.selectedId)
  if (node?.kind !== 'service') return undefined
  const action = serviceAction(node) ?? externalRequest(node)
  if (!action || action.compensates || ('kind' in action && action.kind === 'workflow')) return undefined
  return node
})
</script>
<template>
  <template v-if="task">
    <button class="button" type="button" :disabled="disabled" data-action="service-test" @click="show = true">
      {{ t.workflows.evidence.testStart }}
    </button>
    <RunStartDialog
      v-if="show"
      :key="task.id"
      :task="task"
      :definition="definition"
      :file="file"
      :disabled="disabled"
      @close="show = false"
    />
  </template>
</template>
