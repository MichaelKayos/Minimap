<script setup lang="ts">
/**
 * „Anforderungen importieren“ (workflow-board/62, Spec Entscheidungen 3, 4, 10, 12): Quelle wählen, Felder, Typen und
 * Status zuordnen, Vorschau, dann schreiben und das Ergebnis. Alles kommt als View-Model (`ImportDialogView`), jede
 * Wahl geht als Ereignis zurück (den Ablauf führt der Store `requirements-import`). Je Schritt ist genau ein Knopf hell:
 * „Vorschau“, dann „Importieren“, dann „Zum Feature Backlog“.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { ImportTicketType } from '../../../../shared/workflow/import/mapping'
import type { TriageStatus } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import {
  canImport,
  canPreview,
  type FieldKey,
  type ImportDialogView,
  type ImportLevel,
  type ProblemKind
} from '../../workflow/requirements-import'
import DialogCancelButton from './DialogCancelButton.vue'
import ImportFields from './ImportFields.vue'
import ImportPreview from './ImportPreview.vue'
import ImportResult from './ImportResult.vue'
import ImportSource from './ImportSource.vue'
import ImportStatuses from './ImportStatuses.vue'
import ImportTypes from './ImportTypes.vue'
import WorkflowDialog from './WorkflowDialog.vue'
import './import-dialog.css'

const props = defineProps<{ view: ImportDialogView }>()
const emit = defineEmits<{
  close: []
  choose: []
  field: [key: FieldKey, value: string]
  fields: [open: boolean]
  level: [type: string, level: ImportLevel]
  kind: [type: string, kind: ImportTicketType]
  status: [value: string, status: TriageStatus]
  preview: []
  start: []
  problem: [kind: ProblemKind, open: boolean]
  backlog: []
}>()
const t = useMessages()
const words = computed(() => t.value.workflow.requirementsImport)

const phase = computed(() => props.view.phase)
const writing = computed(() => (phase.value.kind === 'writing' ? phase.value : null))
const result = computed(() => (phase.value.kind === 'done' ? phase.value.result : null))
/** Abschnitte erst, wenn gelesen ist und es Dateien gibt. */
const survey = computed(() => (props.view.survey?.files ? props.view.survey : null))
const previewReady = computed(() => canPreview(props.view))
const importReady = computed(() => canImport(props.view))

/** Der eine Knopf zum Bestätigen: „Vorschau“, dann „Importieren“, dann „Zum Feature Backlog“; dasselbe Element. */
const submitLabel = computed(() =>
  result.value ? words.value.result.toBacklog : props.view.preview ? words.value.submit : words.value.preview.compute
)
const submitReady = computed(() => !!result.value || importReady.value || previewReady.value)
const submitLight = computed(() => !!result.value || !!props.view.preview || previewReady.value)
const submitButton = useTemplateRef('submitButton')

// Nach dem Lesen und nach dem Schreiben war der Knopf mit dem Fokus gesperrt: Der Fokus geht auf den hellen Knopf,
// damit Strg/Cmd+Enter und Esc im Dialog bleiben.
watch(
  () => props.view.phase.kind,
  async (now, before) => {
    if (now !== 'done' && !(now === 'mapping' && before === 'reading')) return
    await nextTick()
    submitButton.value?.focus()
  }
)

/** Strg/Cmd+Enter und der helle Knopf: was gerade dran ist. */
function submit(): void {
  if (result.value) emit('backlog')
  else if (importReady.value) emit('start')
  else if (previewReady.value) emit('preview')
}
</script>

<template>
  <WorkflowDialog
    class="import-dialog"
    wide
    :title="words.title"
    :busy="!!writing"
    @close="emit('close')"
    @submit="submit"
  >
    <ImportSource
      :source="view.source"
      :reading="phase.kind === 'reading'"
      :disabled="!!writing || !!result"
      @choose="emit('choose')"
    />
    <p v-if="view.refusal" class="error" role="alert">{{ words.reasons[view.refusal] }}</p>
    <ImportResult v-if="result" :result="result" />
    <fieldset v-else-if="survey && view.mapping" class="import-sections" :disabled="!!writing">
      <ImportFields
        :fields="view.mapping.fields"
        :open="view.fieldsOpen"
        @field="(key, value) => emit('field', key, value)"
        @toggle="emit('fields', $event)"
      />
      <ImportTypes
        :survey="survey"
        :mapping="view.mapping"
        @level="(type, level) => emit('level', type, level)"
        @kind="(type, kind) => emit('kind', type, kind)"
      />
      <ImportStatuses
        :survey="survey"
        :mapping="view.mapping"
        @status="(value, status) => emit('status', value, status)"
      />
      <ImportPreview
        v-if="view.preview"
        :preview="view.preview"
        :open-problems="view.openProblems"
        @problem="(kind, open) => emit('problem', kind, open)"
      />
    </fieldset>
    <template #actions="{ keys }">
      <p v-if="writing" class="dialog-note import-progress" role="status">
        <progress class="import-progress-bar" :value="writing.done" :max="writing.total"></progress>
        {{ words.writing(writing.done, writing.total) }}
      </p>
      <DialogCancelButton v-if="!result" :shortcut="keys.cancel" :disabled="!!writing" @click="emit('close')" />
      <button
        ref="submitButton"
        type="submit"
        :autofocus="!!result"
        class="button"
        :class="{ primary: submitLight }"
        :disabled="!submitReady"
      >
        {{ submitLabel }} <kbd v-if="submitReady">{{ keys.submit }}</kbd>
      </button>
      <button v-if="!view.preview && !result" type="button" class="button" disabled>{{ words.submit }}</button>
    </template>
  </WorkflowDialog>
</template>
