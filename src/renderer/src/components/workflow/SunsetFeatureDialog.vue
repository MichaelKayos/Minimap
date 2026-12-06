<script setup lang="ts">
/**
 * „Feature einstellen“: optionaler Grund und was mit den offenen Tickets
 * geschieht (.scratch/ai-workflow/issues/16-features-einstellen.md).
 */
import { computed, ref } from 'vue'
import { isOpenWork } from '../../../../shared/workflow/board'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()

const reason = ref('')
const busy = ref(false)
const openTickets = computed(() => workflow.featureTickets.filter(isOpenWork).length)

async function confirm(): Promise<void> {
  const id = workflow.featureId
  if (busy.value || !id) return
  busy.value = true
  try {
    if (await workflow.setSunset(id, reason.value)) emit('close')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog :title="t.workflow.sunset.title" @close="emit('close')" @submit="confirm">
    <p class="path">{{ workflow.feature?.path }}/</p>
    <label class="field">
      <span class="caption">{{ t.workflow.sunset.reason }}</span>
      <textarea v-model="reason" rows="3" maxlength="500" autofocus></textarea>
    </label>
    <p class="hint" role="status">{{ t.workflow.sunset.openTickets(openTickets) }}</p>
    <p class="hint">{{ t.workflow.sunset.hint }}</p>
    <template #actions>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.cancel }}</button>
      <button type="submit" class="button danger" :disabled="busy">
        <AppIcon name="archive" /> {{ t.workflow.sunset.confirm }}
      </button>
    </template>
  </WorkflowDialog>
</template>
