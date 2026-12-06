<script setup lang="ts">
/** „Neues Ticket“ im Board: Titel, Typ, Beschreibung. Nummer und Status vergibt der Hauptprozess. */
import { computed, ref } from 'vue'
import { ticketTypes } from '../../../../shared/workflow/model'
import { api } from '../../app/api'
import { useMessages } from '../../i18n'
import { errorText } from '../../readable-error'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()

const title = ref('')
const type = ref<string>('task')
const description = ref('')
const busy = ref(false)
// Vorgabe aus der Ordner-Einstellung, je Ticket abwählbar.
const startSession = ref(!!workflow.config?.ticketSession)
const problem = ref<string>()
const folder = computed(() => (workflow.feature ? `${workflow.feature.path}/issues/` : ''))

async function create(): Promise<void> {
  const feature = workflow.featureId
  if (busy.value || !feature || !title.value.trim()) return
  busy.value = true
  problem.value = undefined
  try {
    const result = await api.workflow.createTicket({ feature, title: title.value.trim(), type: type.value, description: description.value })
    if (result.kind === 'created') {
      emit('close')
      // Der Hinweis steht im Ticket, nicht in der Ecke: Dort läge er über „Session starten“.
      // Mit Haken startet gleich eine Session am neuen Ticket.
      workflow.openCreated(result.path, t.value.workflow.newTicket.created(result.path), startSession.value)
      return
    }
    problem.value = result.kind === 'failed'
      ? t.value.workflow.ticket.writeFailed(result.message)
      : result.kind !== 'invalid' || result.reason === 'name' || result.reason === 'reserved' ? t.value.workflow.newFeature.invalidName
        : result.reason === 'sunset' ? t.value.workflow.sunset.newTicket : t.value.workflow.newFeature.invalidRoot
  } catch (error) {
    problem.value = t.value.workflow.ticket.writeFailed(errorText(error))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog :title="t.workflow.newTicket.title" @close="emit('close')" @submit="create">
    <p class="path">{{ folder }}</p>
    <label class="field">
      <span class="caption">{{ t.workflow.newTicket.name }}</span>
      <input v-model="title" type="text" maxlength="200" required autofocus />
    </label>
    <label class="field">
      <span class="caption">{{ t.workflow.newTicket.type }}</span>
      <select v-model="type">
        <option v-for="value in ticketTypes" :key="value" :value="value">{{ workflow.typeName(value) }}</option>
      </select>
    </label>
    <label class="field">
      <span class="caption">{{ t.workflow.newTicket.description }}</span>
      <textarea v-model="description" rows="4" maxlength="5000"></textarea>
    </label>
    <p class="hint">{{ t.workflow.newTicket.hint(workflow.columnTitle(workflow.config?.fallback ?? '')) }}</p>
    <label class="toggle">
      <input v-model="startSession" type="checkbox" />
      {{ t.workflow.newTicket.startSession }}
    </label>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.cancel }}</button>
      <button type="submit" class="button primary" :disabled="busy || !title.trim()">
        <AppIcon name="plus" /> {{ t.workflow.newTicket.create }}
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
