<script setup lang="ts">
/**
 * „Anforderungen importieren“ im Board (workflow-board/62): der Dialog mit dem Ablauf aus dem Store
 * `requirements-import`. Jedes Öffnen beginnt neu; geladen erst beim Öffnen (`WorkflowView`).
 */
import { onBeforeUnmount } from 'vue'
import { useRequirementsImportStore } from '../../stores/requirements-import'
import ImportRequirementsDialog from './ImportRequirementsDialog.vue'

const emit = defineEmits<{ close: [] }>()
const store = useRequirementsImportStore()
store.reset()
onBeforeUnmount(store.reset)
</script>

<template>
  <ImportRequirementsDialog
    :view="store.view"
    @close="emit('close')"
    @backlog="store.toBacklog"
    @choose="store.choose"
    @field="store.setField"
    @fields="store.setFieldsOpen"
    @level="store.setLevel"
    @kind="store.setTicketType"
    @status="store.setStatus"
    @preview="store.preview"
    @start="store.start"
    @problem="store.toggleProblem"
  />
</template>
