<script setup lang="ts">
/**
 * „Neues Ticket“ im Board: Titel, Typ, Beschreibung. Nummer und Status vergibt
 * der Hauptprozess. Mit `bug` ist es „Neuer Bug“: Typ `bug`, dazu was
 * passiert, was passieren sollte und die Schritte zum Nachstellen.
 */
import { computed, ref } from 'vue'
import { ticketTypes } from '../../../../shared/workflow/model'
import { api } from '../../app/api'
import { useMessages } from '../../i18n'
import { errorText } from '../../readable-error'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ bug?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()

const title = ref('')
const type = ref<string>(props.bug ? 'bug' : 'task')
const description = ref('')
const actual = ref('')
const expected = ref('')
const steps = ref('')
// Bugs entstehen über „Neuer Bug“ mit ihren eigenen Feldern.
const types = ticketTypes.filter((value) => value !== 'bug')
// Ein Bug braucht außer dem Titel nur, was passiert.
const ready = computed(() => !!title.value.trim() && (!props.bug || !!actual.value.trim()))
const text = computed(() => (props.bug ? t.value.workflow.newBug : t.value.workflow.newTicket))
const busy = ref(false)
// Vorgabe aus der Ordner-Einstellung, je Ticket abwählbar.
const startSession = ref(!!workflow.config?.ticketSession)
const problem = ref<string>()
const folder = computed(() => (workflow.feature ? `${workflow.feature.path}/issues/` : ''))

async function create(): Promise<void> {
  const feature = workflow.featureId
  if (busy.value || !feature || !ready.value) return
  busy.value = true
  problem.value = undefined
  try {
    const result = await api.workflow.createTicket(props.bug
      ? { feature, title: title.value.trim(), type: 'bug', description: actual.value, bug: { actual: actual.value, expected: expected.value, steps: steps.value } }
      : { feature, title: title.value.trim(), type: type.value, description: description.value })
    if (result.kind === 'created') {
      emit('close')
      // Der Hinweis steht im Ticket, nicht in der Ecke: Dort läge er über „Session starten“.
      // Mit Haken startet gleich eine Session am neuen Ticket.
      workflow.openCreated(result.path, text.value.created(result.path), startSession.value)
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
  <WorkflowDialog :title="text.title" @close="emit('close')" @submit="create">
    <p class="path">{{ folder }}</p>
    <label class="field">
      <span class="caption">{{ t.workflow.newTicket.name }}</span>
      <input v-model="title" type="text" maxlength="200" required autofocus />
    </label>
    <template v-if="bug">
      <label class="field">
        <span class="caption">{{ t.workflow.newBug.actual }}</span>
        <textarea v-model="actual" rows="3" maxlength="5000" required></textarea>
      </label>
      <label class="field">
        <span class="caption">{{ t.workflow.newBug.expected }}</span>
        <textarea v-model="expected" rows="2" maxlength="5000"></textarea>
      </label>
      <label class="field">
        <span class="caption">{{ t.workflow.newBug.steps }}</span>
        <textarea v-model="steps" rows="4" maxlength="5000" :placeholder="t.workflow.newBug.stepsPlaceholder"></textarea>
      </label>
    </template>
    <template v-else>
      <label class="field">
        <span class="caption">{{ t.workflow.newTicket.type }}</span>
        <select v-model="type">
          <option v-for="value in types" :key="value" :value="value">{{ workflow.typeName(value) }}</option>
        </select>
      </label>
      <label class="field">
        <span class="caption">{{ t.workflow.newTicket.description }}</span>
        <textarea v-model="description" rows="4" maxlength="5000"></textarea>
      </label>
    </template>
    <p class="hint">{{ text.hint(workflow.columnTitle(workflow.config?.fallback ?? '')) }}</p>
    <label class="toggle">
      <input v-model="startSession" type="checkbox" />
      {{ t.workflow.newTicket.startSession }}
    </label>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.cancel }}</button>
      <button type="submit" class="button primary" :disabled="busy || !ready">
        <AppIcon :name="bug ? 'bug' : 'plus'" /> {{ text.create }}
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
