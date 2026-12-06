<script setup lang="ts">
/**
 * „Feature bearbeiten“: Name und Beschreibung in spec.md. Der Ordner bleibt,
 * damit Tickets, Sessions und Verweise gültig bleiben
 * (.scratch/ai-workflow/issues/18-feature-bearbeiten.md).
 */
import { ref } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../i18n'
import { errorText } from '../../readable-error'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()

const title = ref(workflow.feature?.title ?? '')
const description = ref(workflow.feature?.description ?? '')
const busy = ref(false)
const problem = ref<string>()

/* Einstellen und Wiederbeleben gehören zum Feature, nicht ins Board. */
function sunset(): void {
  emit('close')
  workflow.sunsetOpen = true
}

async function revive(): Promise<void> {
  const id = workflow.featureId
  if (busy.value || !id) return
  busy.value = true
  try {
    if (await workflow.setSunset(id, undefined)) emit('close')
  } finally {
    busy.value = false
  }
}

async function save(): Promise<void> {
  const feature = workflow.feature
  if (busy.value || !feature || !title.value.trim()) return
  busy.value = true
  problem.value = undefined
  const text = t.value.workflow.editFeature
  try {
    // Der Stand von jetzt: Nach einer Meldung „geändert“ gilt der neu gelesene.
    const result = await api.workflow.editFeature({ feature: feature.id, hash: feature.specHash, title: title.value.trim(), description: description.value })
    if (result.kind === 'saved') {
      workflow.boardNotice = { text: text.saved, error: false }
      emit('close')
      return
    }
    problem.value = result.kind === 'failed' ? t.value.workflow.ticket.writeFailed(result.message) : result.kind === 'changed' ? text.changed : text[result.reason]
  } catch (error) {
    problem.value = t.value.workflow.ticket.writeFailed(errorText(error))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog :title="t.workflow.editFeature.title" @close="emit('close')" @submit="save">
    <label class="field">
      <span class="caption">{{ t.workflow.editFeature.name }}</span>
      <input v-model="title" type="text" maxlength="80" required autofocus />
    </label>
    <label class="field">
      <span class="caption">{{ t.workflow.editFeature.description }}</span>
      <textarea v-model="description" rows="4" maxlength="2000"></textarea>
    </label>
    <p class="hint">{{ t.workflow.editFeature.hint(`${workflow.feature?.path ?? ''}/`) }}</p>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions>
      <button v-if="workflow.feature?.sunset" type="button" class="button side-action" :disabled="busy" @click="revive">
        <AppIcon name="history" /> {{ t.workflow.board.revive }}
      </button>
      <button v-else type="button" class="button danger side-action" :disabled="busy || !workflow.feature" @click="sunset">
        <AppIcon name="archive" /> {{ t.workflow.board.sunsetFeature }}
      </button>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.cancel }}</button>
      <button type="submit" class="button primary" :disabled="busy || !title.trim()">
        <AppIcon name="check" /> {{ t.workflow.editFeature.save }}
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
/* Abgesetzt links: folgenreicher als Speichern. */
.side-action {
  margin-inline-end: auto;
}
</style>
