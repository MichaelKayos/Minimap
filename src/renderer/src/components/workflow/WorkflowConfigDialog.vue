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
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { MAX_COLUMNS } from '../../../../shared/workflow/config'
import type { RootProblem, WorkflowConfig } from '../../../../shared/workflow/model'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { latest } from '../../util/latest'
import { errorText } from '../../errors/readable-error'
import { useEnvironmentStore } from '../../stores/environment'
import { useNoticesStore } from '../../stores/notices'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import AppIcon from '../ui/AppIcon.vue'
import ConfigCodeText from './ConfigCodeText.vue'
import ConfigColumnList from './ConfigColumnList.vue'
import ConfigDiscardConfirm from './ConfigDiscardConfirm.vue'
import ConfigFooterActions from './ConfigFooterActions.vue'
import ConfigMappingSection from './ConfigMappingSection.vue'
import ConfigRootState from './ConfigRootState.vue'
import ConfigSessionSection from './ConfigSessionSection.vue'
import ConfigSourceLine from './ConfigSourceLine.vue'
import ConfigTemplatesTab from './ConfigTemplatesTab.vue'
import ConfigWorktreeSection from './ConfigWorktreeSection.vue'
import './config-sections.css'
import {
  addColumnTo,
  arrivalOf,
  canSaveConfig,
  checkedRoot,
  configTabs,
  isRootError,
  saveBlocker,
  saveEffect,
  savedRoot,
  tabAfterKey,
  type ConfigTab
} from '../../workflow/config-dialog'
import { footerNote, isDirty } from '../../workflow/config-form'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const notices = useNoticesStore()
const t = useMessages()

const draft = shallowRef<WorkflowConfig | undefined>(board.config && structuredClone(board.config))
/** Der Stand, von dem der Entwurf ausging: Gegen ihn zählt „geändert“. */
const base = shallowRef<WorkflowConfig | undefined>(board.config)
const environmentName = ref('')
void useEnvironmentStore()
  .load()
  .then((environment) => (environmentName.value = environment?.name ?? ''))
const busy = ref(false)
const failure = ref<string>()

const maxColumns = MAX_COLUMNS

function change(next: WorkflowConfig): void {
  draft.value = next
  confirming.value = false
}

/* Schließen mit geändertem Entwurf: Der Fuß fragt erst. Esc, × und Abbrechen in der Frage bleiben im Dialog. */
const confirming = ref(false)
const dirty = computed(() => isDirty(draft.value, base.value))

/* Ein neuer Stand, während der Dialog offen ist. */
const conflict = ref<'save' | 'outside'>()
watch(
  () => board.config,
  (next) => {
    const arrival = arrivalOf(next, base.value, dirty.value)
    if (!next || arrival === 'ignore') return
    // Gleicher Inhalt, etwa nach „Im Repository speichern“: nichts zu entscheiden.
    if (arrival === 'rebase') return void (base.value = next)
    if (arrival === 'reload') {
      draft.value = structuredClone(next)
      base.value = next
      return
    }
    conflict.value ??= 'outside'
  }
)

/** „Neu laden“: der neue Stand, die Änderungen im Entwurf sind verworfen. */
function reload(): void {
  if (!board.config) return
  draft.value = structuredClone(board.config)
  base.value = board.config
  conflict.value = undefined
  confirming.value = false
  failure.value = undefined
}

/** „Weiter bearbeiten“: Der Entwurf bleibt und gilt als Änderung am neuen Stand. */
function keepEditing(): void {
  base.value = board.config
  conflict.value = undefined
}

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

/* Der Basisordner wird beim Tippen geprüft. */
const rootProblem = ref<RootProblem>()
const rootChecked = ref(false)
const nextCheck = latest()
watch(
  () => draft.value?.root,
  async (root) => {
    rootChecked.value = false
    if (root === undefined) return
    const isLatest = nextCheck()
    // Ein ungültiger Pfad kommt ohne Warten zurück: Der Hinweis steht gleich da.
    const pending = checkedRoot(root, (relative) =>
      api.workflow.checkRoot(relative).then((problem) => problem ?? undefined)
    )
    const found = typeof pending === 'string' ? pending : await pending
    if (!isLatest()) return
    rootProblem.value = found
    rootChecked.value = true
  },
  { immediate: true }
)

function addColumn(): void {
  if (draft.value)
    change(
      addColumnTo(
        draft.value,
        board.tickets.map(({ stage }) => stage),
        t.value.workflow.config.newColumn
      )
    )
}

/** Einen fehlenden Ordner legt „Neues Feature“ an; er hält das Speichern nicht auf. */
const rootError = computed(() => isRootError(rootProblem.value))
const valid = computed(() => canSaveConfig(draft.value, rootChecked.value, rootProblem.value))

/**
 * Warum „Übernehmen“ nicht geht, neben dem Knopf. Nur Anzeige: Die Regeln stehen in `valid`.
 * Während der Prüfung des Ordners schweigt es, sonst flackert es beim Tippen.
 */
const blocker = computed(() => {
  const reason = saveBlocker(draft.value, rootChecked.value, rootProblem.value)
  const texts = t.value.workflow.config
  return reason === 'root' ? texts.blockedRoot : reason === 'title' ? texts.blockedTitle : undefined
})

/*
 * Der Fuß je Reiter: Hinweis, Beschriftung und ob „Speichern“ geht. Im Reiter
 * „Vorlagen“ schreibt Speichern die offene Vorlage in ihre Datei.
 */
const workflowFooter = computed(() => ({
  note: footerNote(failure.value, blocker.value),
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

async function save(): Promise<void> {
  if (!draft.value || !valid.value || busy.value) return
  busy.value = true
  failure.value = undefined
  // Wer trotz Hinweis speichert, hat sich für den Entwurf entschieden.
  if (conflict.value) keepEditing()
  try {
    const effect = saveEffect(
      await board.saveConfig({
        ...draft.value,
        root: savedRoot(draft.value.root),
        epics: board.config?.epics ?? draft.value.epics
      })
    )
    if (effect.kind === 'rootProblem') {
      rootProblem.value = effect.problem
      return
    }
    if (effect.kind === 'conflict') {
      // Nichts geschrieben; der Store kennt jetzt den neuen Stand. Der Entwurf bleibt, bis du wählst.
      conflict.value = 'save'
      return
    }
    if (effect.kind === 'failure') {
      failure.value = effect.message
      return
    }
    notices.showNotice(t.value.workflow.config.saved)
    emit('close')
  } catch (error) {
    failure.value = t.value.workflow.ticket.writeFailed(errorText(error))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog
    v-if="draft"
    class="workflow-config"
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

/* Reiter: wie der Schalter „Board | Liste“, unter der Einleitung. */
/* Nicht schrumpfen: In der scrollenden Spalte würde `overflow: hidden` die Knöpfe sonst abschneiden. */
.workflow-config .config-tabs {
  display: inline-flex;
  flex-shrink: 0;
  align-self: flex-start;
  margin: 12px 16px 0;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: hidden;
}

.workflow-config .config-tabs button {
  min-height: 28px;
  padding: 4px 14px;
  font: inherit;
  font-size: var(--text-m);
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
  outline-offset: -2px;
}

.workflow-config .config-tabs button + button {
  border-left: 1px solid var(--line);
}

.workflow-config .config-tabs button:hover {
  color: var(--text);
  background: var(--hover);
}

.workflow-config .config-tabs button[aria-selected='true'] {
  color: var(--text);
  background: var(--selected);
}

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
