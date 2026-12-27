<script setup lang="ts">
/**
 * „Neues Release …“ (UC1, D8): Version, Name und Zieldatum, dann der Diff der neuen Datei, erst danach entsteht sie.
 * Eine Version, die nicht geht, nennt schon das Feld ihren Grund; lehnt der Hauptprozess ab, steht er am Diff.
 */
import { computed, ref, useTemplateRef } from 'vue'
import { releaseFileName } from '../../../../../shared/releases/version'
import { useMessages } from '../../../composables/use-i18n'
import { useReleasesStore } from '../../../stores/releases'
import { useWorkflowNavigationStore } from '../../../stores/workflow-navigation'
import { useWorkflowStateStore } from '../../../stores/workflow-state'
import { versionProblem } from '../../../workflow/releases-view'
import ReleaseDateField from './ReleaseDateField.vue'
import ReleaseStepsDialog from './ReleaseStepsDialog.vue'

const emit = defineEmits<{ close: [] }>()

const releases = useReleasesStore()
const navigation = useWorkflowNavigationStore()
const board = useWorkflowStateStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)

const version = ref('')
const name = ref('')
const planned = ref('')
const badDate = ref(false)
const dateField = useTemplateRef('dateField')
const reviewing = ref(false)

const typed = computed(() => version.value.trim())
const invalid = computed(() => versionProblem(typed.value, releases.folder?.files ?? []))
const path = computed(
  () => `${board.config?.root ?? board.snapshot?.root ?? ''}/releases/plan/${releaseFileName(typed.value)}`
)
const validVersion = computed(() => !!typed.value && !invalid.value)
const ready = computed(() => validVersion.value && !badDate.value)
const write = computed(() => ({
  create: { version: typed.value, name: name.value.trim() || null, plannedReleaseDate: planned.value || null }
}))

function showDiff(): void {
  reviewing.value = !!dateField.value?.read() && ready.value
}
</script>

<template>
  <ReleaseStepsDialog
    v-model:reviewing="reviewing"
    :title="words.create.title"
    :next="words.create.next"
    :confirm="words.create.confirm"
    :ready="ready"
    :write="write"
    @review="showDiff"
    @saved="navigation.showReleases('open')"
    @close="emit('close')"
  >
    <label class="field">
      <span class="caption">{{ words.fields.version }}</span>
      <input
        v-model="version"
        type="text"
        maxlength="100"
        spellcheck="false"
        required
        autofocus
        :aria-invalid="!!invalid"
        :aria-describedby="invalid && 'release-problem'"
      />
    </label>
    <label class="field">
      <span class="caption">{{ words.fields.name }} <small>{{ t.workflow.newTicket.optional }}</small></span>
      <input v-model="name" type="text" maxlength="200" />
    </label>
    <ReleaseDateField
      ref="dateField"
      v-model="planned"
      :caption="words.fields.planned_release_date"
      optional
      @update:invalid="(invalid) => (badDate = invalid)"
    />
    <div v-if="validVersion" class="field">
      <span class="caption">{{ words.create.file }}</span>
      <p class="path">{{ path }}</p>
    </div>
    <p v-if="invalid" id="release-problem" class="error" role="alert">{{ words.common.reasons[invalid] }}</p>
  </ReleaseStepsDialog>
</template>
