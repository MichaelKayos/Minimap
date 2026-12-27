<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useSessionsStore } from '../../../stores/sessions'
import { useViewOpenStore } from '../../../stores/view-open'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { useMessages } from '../../../composables/use-i18n'
import { setting } from '../../../workflows/forms'
import { taskEffect } from '../../../../../shared/workflows/effects'
import type { WorkflowDefinition, WorkflowNode } from '../../../../../shared/workflows/model'

const props = defineProps<{ node: WorkflowNode; doc: WorkflowDefinition }>()
const viewOpen = useViewOpenStore()
const runs = useWorkflowRunsStore()
const sessions = useSessionsStore()
const t = useMessages()
const labels = computed(() => t.value.workflows.evidence)
const target = computed(() => {
  const effect = taskEffect(props.doc, props.node)
  return 'reason' in effect ? undefined : effect.target
})
const template = computed(() => setting(props.node.settings, 'prompt'))
const destination = computed(() => {
  const matches = sessions.sessions?.filter(
    (s) => target.value === 'selected:' + s.id || (s.title && target.value === 'named:' + s.title)
  )
  return matches?.length === 1 ? matches[0] : undefined
})
const result = ref<boolean>()
watch([template, target], () => {
  result.value = undefined
})
async function copy() {
  result.value = await runs.copyTemplate(template.value)
}
function open() {
  const session = destination.value
  if (session) void viewOpen.showAlone({ kind: 'session', id: session.id, reading: true })
}
</script>
<template>
  <section v-if="target !== 'new'" class="handoff">
    <p class="hint">{{ t.workflows.canvas.fields.unverifiedSession }}</p>
    <button type="button" class="button" data-manual-copy :disabled="!template.trim()" @click="copy">
      {{ labels.copy }}
    </button>
    <button v-if="destination" class="button" type="button" data-manual-open @click="open">
      {{ labels.open }} · {{ destination.title || destination.id }}
    </button>
    <p v-if="result !== undefined" role="status" class="hint">{{ result ? labels.copied : labels.copyFailed }}</p>
  </section>
</template>
<style scoped>
.handoff {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  overflow-wrap: anywhere;
}
button {
  white-space: normal;
  height: auto;
}
</style>
