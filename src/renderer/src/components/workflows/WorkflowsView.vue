<script setup lang="ts">
import { computed, ref, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useWorkflowLibrary } from '../../composables/use-workflow-library'
import WorkflowHeading from './WorkflowHeading.vue'
import WorkflowLibraryBody from './WorkflowLibraryBody.vue'
import RunMonitor from './monitor/RunMonitor.vue'
import WorkflowEditor from './WorkflowEditor.vue'
import WorkflowTransferDialog from './transfer/WorkflowTransferDialog.vue'
import WorkflowActionDialog from './WorkflowActionDialog.vue'

const props = defineProps<{ environmentPath: string }>()
const emit = defineEmits<{ back: [] }>()
const library = useWorkflowLibrary(() => props.environmentPath)
const { store, target, selected, action, example, error, busy, frozen, show, close, submit, go, accept } = library
const transfer = ref<'import' | 'export'>()
function exportCurrent() {
  close()
  transfer.value = 'export'
}
function imported(file: string) {
  transfer.value = undefined
  void go(file)
}
const editorActive = computed(() => !action.value && !transfer.value)
const heading = useTemplateRef('pageHeader')
function focus() {
  if (!action.value) heading.value?.focus()
}
onMounted(focus)
watch([target, selected], async ([next, doc], [previous, before]) => {
  if (next === previous && doc?.id === before?.id) return
  await nextTick()
  focus()
})
const editorKey = computed(() => store.base?.file ?? '')
/** Die Bibliothek führt zurück ins Raster; ein gewählter Workflow über die Kopfzeile der Seitenleiste (app-rahmen/66). */
function back() {
  emit('back')
}
</script>
<template>
  <RunMonitor v-if="target?.run" :key="target.run" :run-id="target.run" active />
  <section v-else class="page workflows" :class="{ 'has-back': !selected }">
    <WorkflowHeading ref="pageHeader" :library="library" @back="back" @import="transfer = 'import'" />
    <WorkflowEditor
      v-if="selected"
      :key="editorKey"
      :definition="selected"
      :editable="!frozen"
      :active="editorActive"
      @change="store.edit"
    />
    <WorkflowLibraryBody v-else :library="library" :environment-path="environmentPath" />
    <WorkflowTransferDialog
      v-if="transfer"
      :mode="transfer"
      :environment="environmentPath"
      @close="transfer = undefined"
      @imported="imported"
    />
    <WorkflowActionDialog
      v-if="action"
      :key="action"
      :action="action"
      :example="example"
      :busy="busy"
      :error="error"
      @transfer="exportCurrent"
      @choose="show"
      @accept="accept"
      @submit="submit"
      @close="close"
    />
  </section>
</template>
