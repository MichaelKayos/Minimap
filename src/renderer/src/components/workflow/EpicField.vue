<script setup lang="ts">
/**
 * Das Feld „Epic“ in „Neues Feature“ und „Feature bearbeiten“ (workflow-board/50):
 * „Kein Epic“, die Epics in ihrer Reihenfolge (auch nur über `epic:` bekannte,
 * als „nicht eingetragen“) und „Neues Epic …“ mit Titel und Beschreibung
 * gleich darunter. Das Epic wird erst angelegt, wenn der Dialog bestätigt.
 */
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { isEpicId } from '../../../../shared/workflow/config'
import { epicOptions, NEW_EPIC, type EpicChoice } from '../../workflow/epic-field'
import NewEpicFields from './NewEpicFields.vue'

const choice = defineModel<EpicChoice>({ required: true })
defineProps<{ invalid?: boolean | undefined }>()

const board = useWorkflowStateStore()
const t = useMessages()
const fields = useTemplateRef('fields')
const selectId = useId()

const words = computed(() => t.value.workflow.epic.field)
const options = computed(() => {
  const all = epicOptions(board.config?.epics ?? [], board.features).map((one) => ({ ...one, readonly: false }))
  const value = choice.value.value
  // Ein vorbelegtes Epic, das es weder gibt noch ein Feature nennt, bleibt wählbar.
  // Eine ungültige ID (von Hand in `epic:` geschrieben) wird nur angezeigt, nicht angeboten: Der Vertrag der Schreibwege nähme sie nicht an.
  if (!value || value === NEW_EPIC || all.some(({ id }) => id === value)) return all
  return [...all, { id: value, title: value, listed: false, readonly: !isEpicId(value) }]
})

/** Titel und Beschreibung des neuen Epics, ohne das Objekt des Aufrufers zu verändern. */
const newTitle = computed({
  get: () => choice.value.title,
  set: (title) => (choice.value = { ...choice.value, title })
})
const newDescription = computed({
  get: () => choice.value.description,
  set: (description) => (choice.value = { ...choice.value, description })
})

function select(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  choice.value = { ...choice.value, value }
  if (value === NEW_EPIC) void nextTick(() => fields.value?.focus())
}
</script>

<template>
  <div class="field epic-field">
    <label class="field">
      <span class="caption">{{ words.label }} <small>{{ t.workflow.newTicket.optional }}</small></span>
      <select :id="selectId" :value="choice.value" @change="select">
        <option value="">{{ words.none }}</option>
        <option v-for="option in options" :key="option.id" :value="option.id" :disabled="option.readonly">
          {{ option.listed ? option.title : words.unlisted(option.id) }}
        </option>
        <option :value="NEW_EPIC">{{ words.newEpic }}</option>
      </select>
    </label>
    <template v-if="choice.value === NEW_EPIC">
      <NewEpicFields ref="fields" v-model:title="newTitle" v-model:description="newDescription" :invalid="invalid" />
      <small v-if="invalid" class="error" role="alert">{{ words.titleMissing }}</small>
    </template>
  </div>
</template>
