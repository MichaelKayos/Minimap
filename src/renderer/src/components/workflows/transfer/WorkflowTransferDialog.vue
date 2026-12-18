<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import ModalDialog from '../../ui/ModalDialog.vue'
import AppIcon from '../../ui/AppIcon.vue'
import WorkflowImport from './WorkflowImport.vue'
import WorkflowExport from './WorkflowExport.vue'
defineProps<{ mode: 'import' | 'export'; environment: string }>()
defineEmits<{ close: []; imported: [file: string] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.library)
const busy = ref(false)
</script>
<template>
  <ModalDialog
    class="modal-dialog form-dialog transfer"
    aria-labelledby="workflow-transfer-title"
    :busy="busy"
    return-focus
    @close="$emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="workflow-transfer-title">{{ mode === 'import' ? labels.importTitle : labels.transfer }}</h1>
      <button
        class="button quiet close"
        type="button"
        :disabled="busy"
        :aria-label="t.workflows.canvas.close"
        @click="$emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <WorkflowImport
      v-if="mode === 'import'"
      v-model:busy="busy"
      :environment="environment"
      @imported="$emit('imported', $event)"
    />
    <WorkflowExport v-else />
  </ModalDialog>
</template>
<style scoped>
.transfer {
  width: min(720px, calc(100vw - 32px));
}
.transfer[open] {
  display: flex;
  flex-direction: column;
}
.transfer :deep(.transfer-body) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  overflow: auto;
  min-height: 0;
  overflow-wrap: anywhere;
}
</style>
