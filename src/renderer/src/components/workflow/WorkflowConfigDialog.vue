<script setup lang="ts">
/**
 * „Workflow konfigurieren“: Basisordner, Spalten, Status-Zuordnung und
 * Session-Start (.scratch/workflow-board/issues/04-workflow-je-umgebung-konfigurieren.md).
 * Geändert wird ein Entwurf; erst „Speichern“ schreibt. Wer schließt, obwohl
 * der Entwurf geändert ist, wird erst gefragt.
 *
 * Zwei Reiter (session-templates/06): „Workflow“ mit diesem Entwurf und
 * „Vorlagen“ (ConfigTemplatesTab.vue), der jede Vorlage für sich in ihre Datei
 * schreibt. Beide bleiben geladen, damit ein Wechsel nichts verwirft. Der Fuß
 * und Strg/Cmd+Enter gehören dem offenen Reiter. Die alten Felder für die
 * erste Nachricht (`prompt`, `featurePrompt`, `boardPrompt`) zeigt der Dialog
 * nicht mehr: Die Vorlagen ersetzen sie.
 *
 * Oben steht, wo die Konfiguration liegt (workflow-board/41). Ändert sie sich,
 * während der Dialog offen ist (von außen oder beim Speichern bemerkt), lädt
 * ein unveränderter Entwurf still neu; ein geänderter bleibt, bis du wählst.
 */
import { computed, ref, useTemplateRef } from 'vue'
import { MAX_COLUMNS } from '../../../../shared/workflow/config'
import { api } from '../../app/api'
import { useConfigDraft } from '../../composables/use-config-draft'
import { useMessages } from '../../composables/use-i18n'
import { useEnvironmentStore } from '../../stores/environment'
import { useNoticesStore } from '../../stores/notices'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import AppIcon from '../ui/AppIcon.vue'
import ConfigCodeText from './ConfigCodeText.vue'
import ConfigColumnList from './ConfigColumnList.vue'
import ConfigDiscardConfirm from '../ui/ConfigDiscardConfirm.vue'
import ConfigFooterActions from './ConfigFooterActions.vue'
import ConfigMappingSection from './ConfigMappingSection.vue'
import ConfigRootState from './ConfigRootState.vue'
import ConfigSessionSection from './ConfigSessionSection.vue'
import ConfigSourceLine from './ConfigSourceLine.vue'
import ConfigTemplatesTab from './ConfigTemplatesTab.vue'
import ConfigWorktreeSection from './ConfigWorktreeSection.vue'
import './config-sections.css'
import { configTabs, type ConfigTab } from '../../workflow/config-dialog'
import { footerNote } from '../../workflow/config-form'
import { tabAfterKey } from '../../util/tabs'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const notices = useNoticesStore()
const t = useMessages()

const {
  draft,
  busy,
  confirming,
  conflict,
  dirty,
  rootProblem,
  rootChecked,
  rootError,
  valid,
  note,
  change,
  reload,
  keepEditing,
  addColumn,
  save
} = useConfigDraft({
  config: () => board.config,
  stages: () => board.tickets.map(({ stage }) => stage),
  checkRoot: (relative) => api.workflow.checkRoot(relative).then((problem) => problem ?? undefined),
  saveConfig: (config) => board.saveConfig(config),
  saved: (text) => notices.showNotice(text),
  close: () => emit('close')
})
const environmentName = ref('')
void useEnvironmentStore()
  .load()
  .then((environment) => (environmentName.value = environment?.name ?? ''))
const maxColumns = MAX_COLUMNS

/* Die Reiter: ein umschaltbarer Schalter wie „Board | Liste“, mit Pfeiltasten. */
const tabs = configTabs
const tab = ref<ConfigTab>('workflow')
const templatesPanel = useTemplateRef<InstanceType<typeof ConfigTemplatesTab>>('templatesPanel')
const templatesDirty = computed<boolean>(() => !!templatesPanel.value?.dirty)
const working = computed<boolean>(() => busy.value || !!templatesPanel.value?.busy)
const tabIndex = (one: ConfigTab): number => (tab.value === one ? 0 : -1)
const tabLabel = (one: ConfigTab): string =>
  one === 'workflow' ? t.value.workflow.config.tabWorkflow : t.value.workflow.config.tabTemplates

function tabKey(event: KeyboardEvent): void {
  const next = tabAfterKey(event.key, tab.value, tabs)
  if (!next) return
  event.preventDefault()
  tab.value = next
  document.getElementById(`workflow-tab-${tab.value}`)?.focus()
}

function requestClose(): void {
  if (!dirty.value && !templatesDirty.value) return emit('close')
  confirming.value = !confirming.value
}

/*
 * Der Fuß je Reiter: Hinweis, Beschriftung und ob „Speichern“ geht. Im Reiter
 * „Vorlagen“ schreibt Speichern die offene Vorlage in ihre Datei.
 */
const workflowFooter = computed(() => ({
  note: note.value,
  cancelLabel: t.value.workflow.config.cancel,
  saveLabel: t.value.workflow.config.save,
  ready: valid.value,
  busy: busy.value
}))
/** Bevor der Reiter „Vorlagen“ eingehängt ist: nichts aufzuhalten, nichts zu speichern. */
const NO_PANEL = { blocker: undefined, builtin: false, canSave: false }
const templatesFooter = computed(() => {
  const { blocker: panelBlocker, builtin, canSave } = templatesPanel.value ?? NO_PANEL
  const texts = t.value.workflow.templates.manage
  return {
    note: footerNote(undefined, panelBlocker),
    cancelLabel: texts.close,
    saveLabel: builtin ? texts.saveAsFile : texts.save,
    ready: canSave,
    busy: working.value
  }
})
const footer = computed(() => (tab.value === 'templates' ? templatesFooter.value : workflowFooter.value))

/** Absenden (Knopf oder Strg/Cmd+Enter): je nach Reiter die Konfiguration oder die offene Vorlage. */
function submit(): void {
  if (tab.value === 'templates') void templatesPanel.value?.save()
  else void save()
}
</script>

<template>
  <WorkflowDialog
    v-if="draft"
    class="workflow-config config-sections"
    :title="t.workflow.config.title"
    wide
    :busy="working"
    @close="requestClose"
    @submit="submit"
  >
    <p class="intro">{{ t.workflow.config.intro(environmentName) }}</p>
    <div class="config-tabs" role="tablist" :aria-label="t.workflow.config.tabs" @keydown="tabKey">
      <button
        v-for="one in tabs"
        :id="`workflow-tab-${one}`"
        :key="one"
        type="button"
        role="tab"
        :aria-selected="tab === one"
        :aria-controls="`workflow-panel-${one}`"
        :tabindex="tabIndex(one)"
        @click="tab = one"
      >
        {{ tabLabel(one) }}
      </button>
    </div>

    <div
      v-show="tab === 'workflow'"
      id="workflow-panel-workflow"
      class="tab-panel"
      role="tabpanel"
      aria-labelledby="workflow-tab-workflow"
    >
      <ConfigSourceLine :dirty="dirty" :conflict="conflict" :busy="busy" @reload="reload" @keep="keepEditing" />

      <!-- Basisordner: das erste Feld des Dialogs (Fokus beim Öffnen). -->
      <section class="group" aria-labelledby="workflow-config-folder">
        <h2 id="workflow-config-folder">{{ t.workflow.config.folder }}</h2>
        <div class="field">
          <label class="caption" for="workflow-root">{{ t.workflow.config.root }}</label>
          <input
            id="workflow-root"
            class="root-input"
            :value="draft.root"
            type="text"
            spellcheck="false"
            maxlength="400"
            required
            autofocus
            :aria-invalid="rootError"
            aria-describedby="workflow-root-state"
            @input="change({ ...draft, root: ($event.target as HTMLInputElement).value })"
          />
          <ConfigRootState :root="draft.root" :problem="rootProblem" :checked="rootChecked" :error="rootError" />
        </div>
      </section>

      <section class="group" aria-labelledby="workflow-config-columns">
        <div class="group-heading">
          <h2 id="workflow-config-columns">{{ t.workflow.config.columns }}</h2>
          <p class="hint">
            <ConfigCodeText v-slot="{ text }" :text="t.workflow.config.columnsHint"
              ><code>{{ text }}</code></ConfigCodeText
            >
          </p>
        </div>
        <ConfigColumnList :config="draft" @change="change" />
        <div class="columns-footer">
          <button
            type="button"
            class="button add-column"
            :disabled="draft.columns.length >= maxColumns"
            @click="addColumn"
          >
            <AppIcon name="plus" /> {{ t.workflow.config.addColumn }}
          </button>
          <small class="column-count">{{ t.workflow.config.columnCount(draft.columns.length, maxColumns) }}</small>
        </div>
      </section>

      <ConfigMappingSection :config="draft" @change="change" />

      <ConfigSessionSection :config="draft" @change="change" />

      <!-- Voreinstellung und Ort der Worktrees je Ordner (worktree-management/05). -->
      <ConfigWorktreeSection :config="draft" :environment-name="environmentName" @change="change" />
    </div>

    <!-- Nach dem Reiter „Workflow“: Dessen erstes Feld bekommt beim Öffnen den Fokus. -->
    <ConfigTemplatesTab
      v-show="tab === 'templates'"
      id="workflow-panel-templates"
      ref="templatesPanel"
      role="tabpanel"
      aria-labelledby="workflow-tab-templates"
    />

    <template #actions="{ keys }">
      <ConfigDiscardConfirm v-if="confirming" @keep="confirming = false" @discard="emit('close')" />
      <!-- Was das Speichern aufhält, steht neben dem Knopf: Der Fuß bleibt beim Scrollen sichtbar. -->
      <ConfigFooterActions v-else :keys="keys" v-bind="footer" @cancel="requestClose" />
    </template>
  </WorkflowDialog>
</template>

<style scoped>
/*
 * Nur diese Instanz des gemeinsamen Rahmens: Kopf und Fuß bleiben stehen,
 * nur die Felder scrollen. So verdeckt nichts ein Feld, und „Übernehmen“
 * ist auch bei langen Vorlagen erreichbar. WorkflowDialog.vue bleibt unverändert.
 * Breiter als andere Dialoge: Der Reiter „Vorlagen“ stellt Liste und Editor nebeneinander.
 */
.workflow-config {
  overflow: hidden;
}

.workflow-dialog.workflow-config {
  width: min(800px, calc(100vw - 24px));
}

/* Reiter unter der Einleitung: `.config-tabs` in styles/dialogs.css. */
.workflow-config .tab-panel {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
}

.workflow-config :deep(form) {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 34px);
}

.workflow-config :deep(.fields) {
  flex: 1 1 auto;
  min-height: 0;
  gap: 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

/* Einleitung: ein Satz, für welchen Ordner das gilt. */
.workflow-config .intro {
  margin: 0;
  padding: 16px 16px 0;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.5;
}
</style>
