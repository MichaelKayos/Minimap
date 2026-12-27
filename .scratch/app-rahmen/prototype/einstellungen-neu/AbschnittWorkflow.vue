<script setup lang="ts">
/**
 * Abschnitt „Workflow › Board“ (app-rahmen/83, Entscheidung 11): Basisordner, Spalten, Zuordnung, Session-Start und
 * Worktrees dieses Ordners, mit den Teilen des Dialogs „Workflow konfigurieren“. Gespeichert wird sofort
 * (Entscheidung 4): Ist der Entwurf geändert und gültig, schreibt ihn `save` kurz nach der letzten Eingabe, beim
 * Verlassen sofort; der Pfad gilt beim Verlassen seines Feldes.
 * Hinweissätze der Teile blendet `einstellungen.css` aus (Entscheidung 8); beim Bau entfallen sie in den Teilen.
 */
import { onMounted, ref, useTemplateRef, watch } from 'vue'
import { MAX_COLUMNS } from '@src/shared/workflow/config'
import { api } from '@src/renderer/src/app/api'
import { useConfigDraft } from '@src/renderer/src/composables/use-config-draft'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ConfigColumnList from '@src/renderer/src/components/workflow/ConfigColumnList.vue'
import ConfigMappingSection from '@src/renderer/src/components/workflow/ConfigMappingSection.vue'
import ConfigRootState from '@src/renderer/src/components/workflow/ConfigRootState.vue'
import ConfigSessionSection from '@src/renderer/src/components/workflow/ConfigSessionSection.vue'
import ConfigWorktreeSection from '@src/renderer/src/components/workflow/ConfigWorktreeSection.vue'
import '@src/renderer/src/components/workflow/config-sections.css'
import SettingsRow from './SettingsRow.vue'
import { useSaveSoon } from './speichern'
import { withoutTooltips } from './tooltips'

const t = useMessages()
const board = useWorkflowStateStore()
const { draft, dirty, valid, busy, failure, rootProblem, rootChecked, rootError, change, addColumn, save } =
  useConfigDraft({
    config: () => board.config,
    stages: () => board.tickets.map(({ stage }) => stage),
    checkRoot: (relative) => api.workflow.checkRoot(relative).then((problem) => problem ?? undefined),
    updateConfig: (build) => board.updateConfig(build)
  })
const environmentName = ref('')
void useEnvironmentStore()
  .load()
  .then((environment) => (environmentName.value = environment?.name ?? ''))

/** Eine Frist wie überall; wer den Abschnitt verlässt, schreibt sofort (Critique Runde 2, F1). */
const saver = useSaveSoon(() => {
  if (dirty.value && valid.value && !busy.value) void save()
})
watch(draft, () => saver.soon())

/** Der Pfad gilt beim Verlassen des Feldes oder mit Enter, nicht nach jeder Tipp-Pause (F26). */
function commitRoot(event: Event): void {
  const value = (event.target as HTMLInputElement).value.trim()
  if (draft.value && value !== draft.value.root) change({ ...draft.value, root: value })
}

const box = useTemplateRef<HTMLElement>('box')
onMounted(() => withoutTooltips(box.value))
</script>

<template>
  <div v-if="draft" ref="box" class="config-sections workflow-config settings-workflow">
    <SettingsRow :label="t.workflow.config.root" setting="base">
      <input
        class="root-input"
        :value="draft.root"
        type="text"
        spellcheck="false"
        maxlength="400"
        required
        :aria-invalid="rootError"
        @change="commitRoot"
        @keydown.enter="commitRoot"
      />
    </SettingsRow>
    <ConfigRootState :root="draft.root" :problem="rootProblem" :checked="rootChecked" :error="rootError" />

    <h2 class="with-action" data-setting="columns">
      {{ t.workflow.config.columns }}
      <span class="scope">{{ t.workflow.config.columnCount(draft.columns.length, MAX_COLUMNS) }}</span>
    </h2>
    <ConfigColumnList :config="draft" @change="change" />
    <button
      type="button"
      class="button quiet add-column"
      :disabled="draft.columns.length >= MAX_COLUMNS"
      @click="addColumn"
    >
      <AppIcon name="plus" /> {{ t.workflow.config.addColumn }}
    </button>

    <div data-setting="mapping"><ConfigMappingSection :config="draft" @change="change" /></div>
    <div data-setting="session"><ConfigSessionSection :config="draft" @change="change" /></div>
    <div data-setting="worktrees">
      <ConfigWorktreeSection :config="draft" :environment-name="environmentName" @change="change" />
    </div>
    <p v-if="failure" role="alert">{{ failure }}</p>
  </div>
</template>
