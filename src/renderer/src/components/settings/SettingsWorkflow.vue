<script setup lang="ts">
/**
 * Abschnitt „Workflow › Board“ der Seite Einstellungen (app-rahmen/90, Entscheidungen 4, 8 und 11; Entwurf
 * `AbschnittWorkflow.vue` aus app-rahmen/83): Ort der Konfiguration, Pfad im Ordner, Spalten, Status-Zuordnung,
 * Session-Start und Worktrees in Zeilen, mit den Teilen des früheren Dialogs „Workflow konfigurieren“. Laden, Schreiben
 * nach der Frist, Pfad beim Verlassen des Feldes und das Zustandswort: `composables/use-board-section.ts`; ohne
 * Konfiguration steht nur das Zustandswort. Die Geltung „Dieser Ordner“ steht im Kopf der Seite.
 */
import { MAX_COLUMNS } from '../../../../shared/workflow/config'
import { useBoardSection } from '../../composables/use-board-section'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import ConfigColumnList from '../workflow/ConfigColumnList.vue'
import ConfigMappingSection from '../workflow/ConfigMappingSection.vue'
import ConfigRootState from '../workflow/ConfigRootState.vue'
import ConfigSessionSection from '../workflow/ConfigSessionSection.vue'
import ConfigSourceLine from '../workflow/ConfigSourceLine.vue'
import ConfigWorktreeSection from '../workflow/ConfigWorktreeSection.vue'
import '../workflow/config-sections.css'
import SettingsRow from './SettingsRow.vue'

const t = useMessages()
const section = useBoardSection()
const { draft, busy, conflict, rootProblem, rootChecked, rootError, state, environmentName } = section
const { change, addColumn, reload, keepEditing, commitRoot } = section
const committed = (event: Event): void => commitRoot((event.target as HTMLInputElement).value)
</script>

<template>
  <div v-if="draft" class="settings-workflow workflow-config">
    <p v-if="state" class="settings-section-state" :class="{ error: state.failed }" role="status">
      {{ state.word }}
    </p>
    <ConfigSourceLine :conflict="conflict" :busy="busy" @reload="reload" @keep="keepEditing" />

    <SettingsRow :label="t.workflow.config.root" setting="base">
      <input
        class="root-input"
        :value="draft.root"
        type="text"
        spellcheck="false"
        maxlength="400"
        required
        :aria-invalid="rootError"
        aria-describedby="workflow-root-state"
        @change="committed"
        @keydown.enter="committed"
      />
    </SettingsRow>
    <ConfigRootState :root="draft.root" :problem="rootProblem" :checked="rootChecked" :error="rootError" />

    <h2 class="with-action" data-setting="columns">
      {{ t.workflow.config.columns }}
      <span class="scope column-count">{{ t.workflow.config.columnCount(draft.columns.length, MAX_COLUMNS) }}</span>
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

    <ConfigMappingSection :config="draft" @change="change" />
    <ConfigSessionSection :config="draft" @change="change" />
    <ConfigWorktreeSection :config="draft" :environment-name="environmentName" @change="change" />
  </div>
  <p v-else-if="state" class="settings-section-state" role="status">{{ state.word }}</p>
</template>
