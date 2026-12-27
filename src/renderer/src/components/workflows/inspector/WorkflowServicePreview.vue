<script setup lang="ts">
import { computed, ref } from 'vue'
import * as v from 'valibot'
import type { WorkflowNode } from '../../../../../shared/workflows/model'
import { servicePreview } from '../../../../../shared/workflows/service'
import { useMessages } from '../../../composables/use-i18n'

const props = defineProps<{ node: WorkflowNode }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.service)
const inputs = ref('{}')
const outputs = ref('{}')
const result = computed(() => {
  const read = v.safeParse(v.pipe(v.string(), v.parseJson(), v.record(v.string(), v.unknown())), inputs.value)
  if (!read.success) return labels.value.input
  const preview = servicePreview(props.node, read.output, outputs.value)
  return 'reason' in preview
    ? labels.value[preview.reason]
    : JSON.stringify({ inputs: preview.inputs, outputs: preview.outputs }, null, 2)
})
</script>
<template>
  <details>
    <summary>{{ labels.example }}</summary>
    <label class="field"><span class="caption">{{ labels.inputs }}</span><textarea rows="3" v-model="inputs" /></label>
    <label class="field"
      ><span class="caption">{{ labels.outputs }}</span><textarea rows="3" v-model="outputs" />
    </label>
    <p class="hint">{{ labels.preview }}</p>
    <pre role="status">{{ result }}</pre>
  </details>
</template>
<style scoped>
pre {
  font: var(--text-s)/1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
