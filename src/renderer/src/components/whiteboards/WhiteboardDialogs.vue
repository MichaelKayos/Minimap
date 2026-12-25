<script setup lang="ts">
/**
 * „Neues Whiteboard“ über der Übersicht: Beitrag der Canvas zu den Dialogen der Umgebung (`dialogs`,
 * erweiterungen/36). Den Dialog lädt erst das Öffnen; was er anlegt, steht in `stores/whiteboard-create-dialog.ts`.
 */
import { defineAsyncComponent } from 'vue'
import { useWhiteboardCreateDialogStore } from '../../stores/whiteboard-create-dialog'

const WhiteboardCreateDialog = defineAsyncComponent(() => import('./WhiteboardCreateDialog.vue'))
const dialog = useWhiteboardCreateDialogStore()
</script>

<template>
  <WhiteboardCreateDialog
    v-if="dialog.request"
    :scope="dialog.request.scope"
    :template="dialog.request.template"
    @close="dialog.close()"
  />
</template>
