<script setup lang="ts">
/**
 * Rückfrage zu einem Ticket („#02 schließen?“, „#02 archivieren?“) im Rahmen
 * der Workflow-Dialoge statt `window.confirm`. Esc und „Abbrechen“ lassen
 * alles, wie es ist; der Knopf zum Bestätigen hat den Fokus.
 */
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'
import WorkflowDialog from './WorkflowDialog.vue'

defineProps<{ title: string; text: string; confirm: string; icon: 'check' | 'archive' }>()
const emit = defineEmits<{ close: []; confirm: [] }>()

const t = useMessages()
</script>

<template>
  <WorkflowDialog :title="title" @close="emit('close')" @submit="emit('confirm')">
    <p class="ticket-confirm-text">{{ text }}</p>
    <template #actions>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.cancel }} <kbd>Esc</kbd></button>
      <button type="submit" class="button primary" autofocus>
        <AppIcon :name="icon" /> {{ confirm }}
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.ticket-confirm-text {
  margin: 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
</style>
