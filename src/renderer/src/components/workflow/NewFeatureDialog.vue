<script setup lang="ts">
/**
 * „Neues Feature“: Name, Ordnername und Beschreibung; legt spec.md und issues/
 * an. Ist es eingestellt, kommt das Ticket „Erstes Konzept“ dazu, und gleich
 * startet eine Session daran, die nach dem Feature fragt.
 */
import { computed, ref } from 'vue'
import { folderSlug } from '../../../../shared/workflow/markdown'
import type { CreateResult } from '../../../../shared/workflow/model'
import { FEATURE_SLUG, isReservedName } from '../../../../shared/workflow/paths'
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
const slug = ref('')
const slugEdited = ref(false)
const description = ref('')
const busy = ref(false)
const problem = ref<string>()
/** Nach einem Teilzustand: Fehlendes ergänzen, ohne Vorhandenes zu ändern. */
const offerComplete = ref(false)

const root = computed(() => workflow.config?.root ?? workflow.snapshot?.root ?? '')
const shownSlug = computed(() => (slugEdited.value ? slug.value : folderSlug(title.value)))
const resultPath = computed(() => `${root.value}/${shownSlug.value || '…'}/spec.md · issues/`)
const slugProblem = computed(() => {
  if (!shownSlug.value) return undefined
  if (!FEATURE_SLUG.test(shownSlug.value)) return t.value.workflow.newFeature.invalidName
  if (isReservedName(shownSlug.value)) return t.value.workflow.newFeature.reserved
  return undefined
})

function editSlug(event: Event): void {
  slug.value = (event.target as HTMLInputElement).value
  slugEdited.value = !!slug.value
  offerComplete.value = false
}

function describe(result: Exclude<CreateResult, { kind: 'created' }>): string {
  const text = t.value.workflow.newFeature
  if (result.kind === 'exists') return text.exists
  if (result.kind === 'invalid') return result.reason === 'reserved' ? text.reserved : result.reason === 'root' ? text.invalidRoot : text.invalidName
  return `${t.value.workflow.ticket.writeFailed(result.message)} ${text.partial(result.created)}`
}

async function create(complete = false): Promise<void> {
  if (busy.value || !title.value.trim() || !shownSlug.value || slugProblem.value) return
  busy.value = true
  problem.value = undefined
  try {
    const result = await api.workflow.createFeature({
      slug: shownSlug.value, title: title.value.trim(), description: description.value.trim(), complete
    })
    if (result.kind === 'created') {
      emit('close')
      workflow.openCreatedFeature(shownSlug.value)
      void workflow.startFeatureSession({ title: title.value.trim(), path: result.path, description: description.value.trim(), ticket: result.ticket })
      return
    }
    problem.value = describe(result)
    offerComplete.value = result.kind === 'failed' && result.created.length > 0
  } catch (error) {
    problem.value = t.value.workflow.ticket.writeFailed(errorText(error))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog :title="t.workflow.newFeature.title" @close="emit('close')" @submit="create()">
    <label class="field">
      <span class="caption">{{ t.workflow.newFeature.name }}</span>
      <input v-model="title" type="text" maxlength="80" required autofocus @input="offerComplete = false" />
    </label>
    <label class="field">
      <span class="caption">{{ t.workflow.newFeature.slug }}</span>
      <input
        :value="shownSlug"
        type="text"
        maxlength="40"
        spellcheck="false"
        required
        :aria-invalid="!!slugProblem"
        aria-describedby="feature-slug-hint feature-result"
        @input="editSlug"
      />
      <small id="feature-slug-hint">{{ slugProblem ?? t.workflow.newFeature.slugHint }}</small>
    </label>
    <div class="field">
      <span class="caption">{{ t.workflow.newFeature.result }}</span>
      <p id="feature-result" class="path">{{ resultPath }}</p>
    </div>
    <label class="field">
      <span class="caption">{{ t.workflow.newFeature.description }}</span>
      <textarea v-model="description" rows="3" maxlength="2000"></textarea>
    </label>
    <p class="hint">{{ workflow.config?.featureSession ? t.workflow.newFeature.hintWithSession : t.workflow.newFeature.hint }}</p>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions>
      <button v-if="offerComplete" type="button" class="button" :disabled="busy" @click="create(true)">
        {{ t.workflow.newFeature.complete }}
      </button>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.cancel }}</button>
      <button type="submit" class="button primary" :disabled="busy || !title.trim() || !shownSlug || !!slugProblem">
        <AppIcon name="folder" /> {{ t.workflow.newFeature.create }}
      </button>
    </template>
  </WorkflowDialog>
</template>
