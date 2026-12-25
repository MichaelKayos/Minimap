<script setup lang="ts">
/**
 * Name, Status und Zieldatum auf der Seite eines Releases ändern (A1, D4); ein abgesagtes lässt sich nur wieder auf
 * geplant setzen (D13). Eingaben sammelt der Store `release-edits`; „Speichern …“ zeigt erst den Diff (D8).
 */
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { statusChoices, type ReleaseEdit } from '../../../../../shared/releases/details'
import { isOpenRelease } from '../../../../../shared/releases/model'
import { useMessages } from '../../../composables/use-i18n'
import { useReleaseEditsStore } from '../../../stores/release-edits'
import { useReleasePlanningStore } from '../../../stores/release-planning'
import { useWorkflowDialogsStore } from '../../../stores/workflow-dialogs'
import type { ShownRelease } from '../../../workflow/releases-view'
import ReleaseDateField from './ReleaseDateField.vue'

const props = defineProps<{ entry: ShownRelease }>()

const edits = useReleaseEditsStore()
const planning = useReleasePlanningStore()
const dialogs = useWorkflowDialogsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)

const release = computed(() => props.entry.release)
const open = computed(() => isOpenRelease(release.value))
const edit = computed(() => edits.editOf(props.entry.fileName))
const change = (step: ReleaseEdit): void => edits.edit(props.entry.fileName, step, release.value)
const name = computed({
  get: () => edit.value.name ?? release.value.name ?? '',
  set: (value) => change({ name: value })
})
const status = computed({
  get: () => edit.value.status ?? release.value.status,
  set: (value) => change({ status: value })
})
const planned = computed({
  get: () => edit.value.plannedReleaseDate ?? release.value.plannedReleaseDate ?? '',
  set: (value) => change({ plannedReleaseDate: value })
})
const choices = computed(() => statusChoices(release.value))

const badDate = ref(false)
const invalidDate = computed(() => open.value && badDate.value)
/** Absagen schließt das Release: Züge, die es berühren, gingen verloren. */
const blocked = computed(
  () => invalidDate.value || (edit.value.status === 'cancelled' && planning.touches(props.entry.fileName))
)

const form = useTemplateRef('form')
const plannedField = useTemplateRef('plannedField')
/** „Verwerfen“ baut die Felder neu auf: Ein halb getipptes Datum ginge durch das Zuweisen von `''` nicht weg. */
const round = ref(0)

function save(): void {
  if (plannedField.value?.read() === false) return
  if (!blocked.value && edits.isEdited(props.entry.fileName))
    dialogs.show({ kind: 'save-release', fileName: props.entry.fileName })
}

async function discard(): Promise<void> {
  edits.discard(props.entry.fileName)
  round.value++
  await nextTick()
  form.value?.querySelector<HTMLElement>('input, select')?.focus()
}
</script>

<template>
  <form :key="round" ref="form" class="release-form" novalidate @submit.prevent="save">
    <label v-if="open" class="name">
      <span class="caption">{{ words.fields.name }}</span>
      <input v-model="name" type="text" maxlength="200" />
    </label>
    <label>
      <span class="caption">{{ words.fields.status }}</span>
      <select v-model="status">
        <option v-for="choice in choices" :key="choice" :value="choice">{{ words.common.status[choice] }}</option>
      </select>
    </label>
    <ReleaseDateField
      v-if="open"
      ref="plannedField"
      v-model="planned"
      :caption="words.fields.planned_release_date"
      @update:invalid="(invalid) => (badDate = invalid)"
    />
    <div v-if="edits.isEdited(entry.fileName) || invalidDate" class="form-actions">
      <button type="button" class="button quiet" @click="discard">{{ words.common.discard }}</button>
      <button type="submit" class="button" :disabled="blocked">{{ words.common.save }}</button>
    </div>
  </form>
</template>

<style scoped>
.release-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 8px 16px;
  width: 100%;
  margin: 4px 0 8px;
}

label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.name {
  flex: 0 1 320px;
}

.caption {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.form-actions {
  display: flex;
  gap: 8px;
}

/* Unter den Feldern und Knöpfen, über die ganze Breite. */
.release-form :deep(.release-date-problem) {
  flex: 1 0 100%;
  order: 1;
  font-size: var(--text-m);
}
</style>
