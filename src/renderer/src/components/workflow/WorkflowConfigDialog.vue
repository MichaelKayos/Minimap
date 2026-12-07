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
import { changeResolvedColumn, moveColumn, newColumnId, removeColumn } from '../../../../shared/workflow/config'
import { columnColors, triageStatuses, type ColumnColor, type RootProblem, type TriageStatus, type WorkflowConfig } from '../../../../shared/workflow/model'
import { relativePath } from '../../../../shared/workflow/paths'
import { api } from '../../app/api'
import { useMessages } from '../../i18n'
import { errorText } from '../../readable-error'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import ConfigColorPicker from './ConfigColorPicker.vue'
import ConfigDiscardConfirm from './ConfigDiscardConfirm.vue'
import ConfigSourceLine from './ConfigSourceLine.vue'
import ConfigTemplatesTab from './ConfigTemplatesTab.vue'
import { codeParts, isDirty, keepReason } from './config-form'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const workflow = useWorkflowStore()
const terminals = useTerminalsStore()
const t = useMessages()

const draft = shallowRef<WorkflowConfig | undefined>(workflow.config && structuredClone(workflow.config))
/** Der Stand, von dem der Entwurf ausging: Gegen ihn zählt „geändert“. */
const base = shallowRef<WorkflowConfig | undefined>(workflow.config)
const environmentName = ref('')
void api.app.environment().then((environment) => (environmentName.value = environment?.name ?? ''))
const busy = ref(false)
const failure = ref<string>()

/** Mehr Spalten nimmt der Dialog nicht an. */
const maxColumns = 12

function change(next: WorkflowConfig): void {
  draft.value = next
  confirming.value = false
}

/* Schließen mit geändertem Entwurf: Der Fuß fragt erst. Esc, × und Abbrechen in der Frage bleiben im Dialog. */
const confirming = ref(false)
const dirty = computed(() => isDirty(draft.value, base.value))

/* Ein neuer Stand, während der Dialog offen ist. */
const conflict = ref<'save' | 'outside'>()
watch(() => workflow.config, (next) => {
  const before = base.value
  if (!next || next === before) return
  // Gleicher Inhalt, etwa nach „Im Repository speichern“: nichts zu entscheiden.
  if (!isDirty(next, before)) return void (base.value = next)
  if (!dirty.value) {
    draft.value = structuredClone(next)
    base.value = next
    return
  }
  conflict.value ??= 'outside'
})

/** „Neu laden“: der neue Stand, die Änderungen im Entwurf sind verworfen. */
function reload(): void {
  if (!workflow.config) return
  draft.value = structuredClone(workflow.config)
  base.value = workflow.config
  conflict.value = undefined
  confirming.value = false
  failure.value = undefined
}

/** „Weiter bearbeiten“: Der Entwurf bleibt und gilt als Änderung am neuen Stand. */
function keepEditing(): void {
  base.value = workflow.config
  conflict.value = undefined
}

/* Die Reiter: ein umschaltbarer Schalter wie „Board | Liste“, mit Pfeiltasten. */
type Tab = 'workflow' | 'templates'
const tabs: Tab[] = ['workflow', 'templates']
const tab = ref<Tab>('workflow')
const templatesPanel = useTemplateRef<InstanceType<typeof ConfigTemplatesTab>>('templatesPanel')
const templatesDirty = computed<boolean>(() => !!templatesPanel.value?.dirty)
const working = computed<boolean>(() => busy.value || !!templatesPanel.value?.busy)

function tabKey(event: KeyboardEvent): void {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  const at = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (tabs.indexOf(tab.value) + step + tabs.length) % tabs.length
  if (!step && event.key !== 'Home' && event.key !== 'End') return
  event.preventDefault()
  tab.value = tabs[at] ?? 'workflow'
  document.getElementById(`workflow-tab-${tab.value}`)?.focus()
}

function requestClose(): void {
  if (!dirty.value && !templatesDirty.value) return emit('close')
  confirming.value = !confirming.value
}

/* Der Basisordner wird beim Tippen geprüft. */
const rootProblem = ref<RootProblem>()
const rootChecked = ref(false)
let check = 0
watch(() => draft.value?.root, async (root) => {
  rootChecked.value = false
  if (root === undefined) return
  const mine = ++check
  const relative = relativePath(root)
  const found = relative === undefined ? 'invalid' : await api.workflow.checkRoot(relative).catch(() => 'unreadable' as const)
  if (mine !== check) return
  rootProblem.value = found
  rootChecked.value = true
}, { immediate: true })

/** Spalten, in denen offene Tickets per `stage` stehen: Sie lassen sich nicht entfernen. */
const usedStages = computed(() => [...new Set(workflow.tickets.filter(({ status }) => status !== 'resolved').map(({ stage }) => stage).filter(Boolean))])
/** Warum eine Spalte bleiben muss; steht sichtbar an der Zeile, der Knopf bleibt per Tab erreichbar (Bug 29). */
const reasonOf = (id: string) => (draft.value ? keepReason(draft.value, id, usedStages.value) : undefined)

function remove(id: string): void {
  if (!draft.value || reasonOf(id)) return
  change(removeColumn(draft.value, id))
}

function reasonText(id: string): string | undefined {
  const reason = reasonOf(id)
  return reason && t.value.workflow.config.keepReason[reason]
}

function removeLabel(id: string, title: string): string {
  const reason = reasonOf(id)
  const texts = t.value.workflow.config
  return reason ? texts.keepReasonLong[reason](title || id) : texts.remove(title || id)
}

const openColumns = computed(() => draft.value?.columns.filter(({ id }) => id !== draft.value?.mapping.resolved) ?? [])

function setTitle(id: string, title: string): void {
  if (!draft.value) return
  change({ ...draft.value, columns: draft.value.columns.map((column) => (column.id === id ? { ...column, title } : column)) })
}

function setColor(id: string, color: ColumnColor): void {
  const found = columnColors.find((one) => one === color)
  if (!draft.value || !found) return
  change({ ...draft.value, columns: draft.value.columns.map((column) => (column.id === id ? { ...column, color: found } : column)) })
}

function addColumn(): void {
  if (!draft.value) return
  const id = newColumnId(draft.value, workflow.tickets.map(({ stage }) => stage))
  // Vor der geschlossenen Spalte, wenn sie die letzte ist.
  const columns = [...draft.value.columns]
  const closedAt = columns.findIndex((column) => column.id === draft.value!.mapping.resolved)
  const at = closedAt === columns.length - 1 ? closedAt : columns.length
  columns.splice(at, 0, { id, title: t.value.workflow.config.newColumn, color: 'slate' })
  change({ ...draft.value, columns })
}

function setMapping(status: TriageStatus, column: string): void {
  if (!draft.value) return
  if (status === 'resolved') return change(changeResolvedColumn(draft.value, column))
  change({ ...draft.value, mapping: { ...draft.value.mapping, [status]: column } })
}

/** Einen fehlenden Ordner legt „Neues Feature“ an; er hält das Speichern nicht auf. */
const rootError = computed(() => !!rootProblem.value && rootProblem.value !== 'missing')
const valid = computed(() =>
  !!draft.value && rootChecked.value && !rootError.value && draft.value.columns.every(({ title }) => title.trim()))

/**
 * Warum „Übernehmen“ nicht geht, neben dem Knopf. Nur Anzeige: Die Regeln stehen in `valid`.
 * Während der Prüfung des Ordners schweigt es, sonst flackert es beim Tippen.
 */
const blocker = computed(() => {
  const config = draft.value
  const texts = t.value.workflow.config
  if (!config || !rootChecked.value) return undefined
  if (rootError.value) return texts.blockedRoot
  if (config.columns.some(({ title }) => !title.trim())) return texts.blockedTitle
  return undefined
})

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
    const result = await workflow.saveConfig({ ...draft.value, root: relativePath(draft.value.root) ?? draft.value.root })
    if (result.kind === 'invalid') {
      rootProblem.value = result.problem
      return
    }
    if (result.kind === 'changed') {
      // Nichts geschrieben; der Store kennt jetzt den neuen Stand. Der Entwurf bleibt, bis du wählst.
      conflict.value = 'save'
      return
    }
    if (result.kind !== 'saved') {
      failure.value = result.message
      return
    }
    terminals.showNotice(t.value.workflow.config.saved)
    emit('close')
  } catch (error) {
    failure.value = t.value.workflow.ticket.writeFailed(errorText(error))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog v-if="draft" class="workflow-config" :title="t.workflow.config.title" wide :busy="working" @close="requestClose" @submit="submit">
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
        :tabindex="tab === one ? 0 : -1"
        @click="tab = one"
      >
        {{ one === 'workflow' ? t.workflow.config.tabWorkflow : t.workflow.config.tabTemplates }}
      </button>
    </div>

    <div v-show="tab === 'workflow'" id="workflow-panel-workflow" class="tab-panel" role="tabpanel" aria-labelledby="workflow-tab-workflow">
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
        <small
          id="workflow-root-state"
          class="root-state"
          :class="{ error: rootError, missing: rootProblem === 'missing', ok: rootChecked && !rootProblem }"
          role="status"
        >
          <template v-if="rootProblem">
            {{ t.workflow.features.rootProblem(draft.root, rootProblem) }}
            <template v-if="rootProblem === 'missing'"> {{ t.workflow.features.missingRootHint }}</template>
          </template>
          <template v-else-if="rootChecked"><AppIcon name="check" /> {{ t.workflow.config.rootOk }}</template>
          <template v-else>{{ t.workflow.config.rootHint }}</template>
        </small>
      </div>
    </section>

    <section class="group" aria-labelledby="workflow-config-columns">
      <div class="group-heading">
        <h2 id="workflow-config-columns">{{ t.workflow.config.columns }}</h2>
        <p class="hint">
          <template v-for="(part, index) in codeParts(t.workflow.config.columnsHint)" :key="index"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template>
        </p>
      </div>
      <ol class="columns">
        <li v-for="(column, index) in draft.columns" :key="column.id" class="column-row">
          <span class="position" aria-hidden="true">{{ index + 1 }}</span>
          <input
            class="column-title"
            :value="column.title"
            type="text"
            maxlength="40"
            required
            :aria-label="t.workflow.config.columnName(index + 1)"
            :aria-invalid="!column.title.trim()"
            @input="setTitle(column.id, ($event.target as HTMLInputElement).value)"
          />
          <span class="column-meta">
            <code class="column-id" :title="column.id">{{ column.id }}</code>
            <span v-if="reasonText(column.id)" class="keep-reason">
              <AppIcon name="lock" /> {{ reasonText(column.id) }}
            </span>
          </span>
          <ConfigColorPicker
            class="column-color"
            :color="column.color"
            :label="t.workflow.config.colorButton(index + 1, t.workflow.colors[column.color])"
            :group-label="t.workflow.config.columnColor(index + 1)"
            @change="setColor(column.id, $event)"
          />
          <div class="row-actions">
            <button type="button" class="icon-button" :disabled="index === 0" :aria-label="t.workflow.config.left(column.title)" :title="t.workflow.config.left(column.title)" @click="change(moveColumn(draft, column.id, -1))">
              <AppIcon name="left" />
            </button>
            <button type="button" class="icon-button" :disabled="index === draft.columns.length - 1" :aria-label="t.workflow.config.right(column.title)" :title="t.workflow.config.right(column.title)" @click="change(moveColumn(draft, column.id, 1))">
              <AppIcon name="right" />
            </button>
            <!-- Gesperrt per aria-disabled, nicht disabled: So erreicht ihn die Tastatur, und der Grund wird vorgelesen. -->
            <button
              type="button"
              class="icon-button remove"
              :aria-disabled="!!reasonOf(column.id)"
              :aria-label="removeLabel(column.id, column.title)"
              :title="removeLabel(column.id, column.title)"
              @click="remove(column.id)"
            >
              <svg class="ui-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 6h12M8.5 6V4.5h3V6M5.5 6l.7 9.6a1 1 0 0 0 1 .9h5.6a1 1 0 0 0 1-.9L14.5 6M8.5 9v4.5m3-4.5v4.5" />
              </svg>
            </button>
          </div>
        </li>
      </ol>
      <div class="columns-footer">
        <button type="button" class="button add-column" :disabled="draft.columns.length >= maxColumns" @click="addColumn"><AppIcon name="plus" /> {{ t.workflow.config.addColumn }}</button>
        <small class="column-count">{{ t.workflow.config.columnCount(draft.columns.length, maxColumns) }}</small>
      </div>
    </section>

    <section class="group" aria-labelledby="workflow-config-mapping">
      <div class="group-heading">
        <h2 id="workflow-config-mapping">{{ t.workflow.config.mapping }}</h2>
        <p class="hint">
          <template v-for="(part, index) in codeParts(t.workflow.config.mappingHint)" :key="index"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template>
        </p>
      </div>
      <label class="field">
        <span class="caption">{{ t.workflow.config.fallback }}</span>
        <select :value="draft.fallback" @change="change({ ...draft, fallback: ($event.target as HTMLSelectElement).value })">
          <option v-for="column in openColumns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
        </select>
      </label>
      <div class="mapping">
        <label v-for="status in triageStatuses" :key="status" class="mapping-row">
          <span class="status">
            <span class="status-name">{{ t.workflow.statusWords[status] }}</span>
            <code>{{ status }}</code>
          </span>
          <AppIcon name="arrow" />
          <select :value="draft.mapping[status]" @change="setMapping(status, ($event.target as HTMLSelectElement).value)">
            <option v-for="column in status === 'resolved' ? draft.columns : openColumns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
          </select>
        </label>
      </div>
    </section>

    <section class="group" aria-labelledby="workflow-config-session">
      <h2 id="workflow-config-session">{{ t.workflow.config.session }}</h2>
      <div class="field">
        <label class="caption" for="workflow-session-target">{{ t.workflow.config.target }}</label>
        <select id="workflow-session-target" :value="draft.sessionTarget" aria-describedby="workflow-session-target-hint" @change="change({ ...draft, sessionTarget: ($event.target as HTMLSelectElement).value })">
          <option value="">{{ t.workflow.config.keepColumn }}</option>
          <option v-for="column in openColumns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
        </select>
        <small id="workflow-session-target-hint">{{ t.workflow.config.targetHint }}</small>
      </div>
      <div class="toggle-row">
        <label class="toggle">
          <input
            type="checkbox"
            :checked="draft.ticketSession"
            aria-describedby="workflow-ticket-session-hint"
            @change="change({ ...draft, ticketSession: ($event.target as HTMLInputElement).checked })"
          />
          {{ t.workflow.config.ticketSession }}
        </label>
        <small id="workflow-ticket-session-hint" class="toggle-hint">{{ t.workflow.config.ticketSessionHint }}</small>
      </div>
      <div class="toggle-row">
        <label class="toggle">
          <input
            type="checkbox"
            :checked="draft.featureSession"
            aria-describedby="workflow-feature-session-hint"
            @change="change({ ...draft, featureSession: ($event.target as HTMLInputElement).checked })"
          />
          {{ t.workflow.config.featureSession }}
        </label>
        <small id="workflow-feature-session-hint" class="toggle-hint">{{ t.workflow.config.featureSessionHint }}</small>
      </div>
    </section>
    </div>

    <!-- Nach dem Reiter „Workflow“: Dessen erstes Feld bekommt beim Öffnen den Fokus. -->
    <ConfigTemplatesTab v-show="tab === 'templates'" id="workflow-panel-templates" ref="templatesPanel" role="tabpanel" aria-labelledby="workflow-tab-templates" />

    <template #actions="{ keys }">
      <ConfigDiscardConfirm v-if="confirming" @keep="confirming = false" @discard="emit('close')" />
      <!-- Reiter „Vorlagen“: Speichern schreibt die offene Vorlage in ihre Datei. -->
      <template v-else-if="tab === 'templates'">
        <p v-if="templatesPanel?.blocker" class="footer-note">{{ templatesPanel.blocker }}</p>
        <button type="button" class="button quiet" :disabled="working" @click="requestClose">{{ t.workflow.templates.manage.close }} <kbd>{{ keys.cancel }}</kbd></button>
        <button type="submit" class="button primary" :disabled="!templatesPanel?.canSave || working">
          {{ templatesPanel?.builtin ? t.workflow.templates.manage.saveAsFile : t.workflow.templates.manage.save }} <kbd v-if="!working">{{ keys.submit }}</kbd>
        </button>
      </template>
      <template v-else>
        <!-- Was das Speichern aufhält, steht neben dem Knopf: Der Fuß bleibt beim Scrollen sichtbar. -->
        <p v-if="failure" class="footer-note error" role="alert">{{ failure }}</p>
        <p v-else-if="blocker" class="footer-note">{{ blocker }}</p>
        <button type="button" class="button quiet" :disabled="busy" @click="requestClose">{{ t.workflow.config.cancel }} <kbd>{{ keys.cancel }}</kbd></button>
        <button type="submit" class="button primary" :disabled="!valid || busy">{{ t.workflow.config.save }} <kbd v-if="!busy">{{ keys.submit }}</kbd></button>
      </template>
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

.workflow-config :deep(.dialog-heading),
.workflow-config :deep(.dialog-actions) {
  flex-shrink: 0;
}

.workflow-config :deep(.dialog-actions) {
  flex-wrap: wrap;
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

.workflow-config .hint code,
.workflow-config .mapping-row code {
  padding: 0 4px;
  color: var(--text);
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: nowrap;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

/* Abschnitte: gleiche Abstände, durch eine Linie getrennt. */
.workflow-config .group {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 16px;
}

.workflow-config .group + .group {
  border-top: 1px solid var(--line);
}

.workflow-config .group-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.workflow-config .group h2 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 600;
  line-height: 1.3;
}

.workflow-config .group-heading .hint {
  line-height: 1.5;
}

/* Basisordner: Pfad in Mono. Der Zustand als Wort, gefunden mit Haken; nur ein Fehler ist rot. */
.workflow-config .field .root-input {
  font-family: var(--mono);
  font-size: var(--text-m);
}

.workflow-config small.root-state {
  line-height: 1.5;
}

.workflow-config small.root-state.ok {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text);
}

.workflow-config small.root-state .ui-icon {
  width: 14px;
  height: 14px;
}

.workflow-config small.root-state.error {
  color: var(--red);
}

/* Spalten: eine Zeile je Spalte; der Ton steht nur im Farbfeld, nicht als Streifen. */
.workflow-config .columns {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.workflow-config .column-row {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto auto auto;
  grid-template-areas: 'position title meta color actions';
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.workflow-config .column-row:focus-within {
  border-color: var(--line-hover);
}

.workflow-config .position {
  grid-area: position;
  color: var(--hidden);
  font-family: var(--mono);
  font-size: var(--text-s);
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.workflow-config .column-row .column-title {
  grid-area: title;
  min-width: 0;
  width: 100%;
}

/* Feste Breite in jeder Zeile, damit die Namensfelder untereinander gleich breit sind. */
.workflow-config .column-meta {
  grid-area: meta;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0;
  width: 136px;
  min-width: 0;
}

.workflow-config .column-id {
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Warum die Spalte bleibt: sichtbar an der Zeile, nicht nur im Tooltip. */
.workflow-config .keep-reason {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.4;
  white-space: nowrap;
}

.workflow-config .keep-reason .ui-icon {
  width: 12px;
  height: 12px;
}

.workflow-config .column-color {
  grid-area: color;
}

.workflow-config .row-actions {
  grid-area: actions;
  display: flex;
  align-items: center;
}

.workflow-config .row-actions .remove:hover:not([aria-disabled='true']) {
  color: var(--red);
}

/* Gesperrt, aber fokussierbar: wie ein gesperrter Knopf, ohne Hover. */
.workflow-config .row-actions .remove[aria-disabled='true'] {
  opacity: 0.48;
  cursor: default;
}

.workflow-config .row-actions .remove[aria-disabled='true']:hover {
  color: var(--muted);
  background: transparent;
}

.workflow-config .columns-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.workflow-config small.column-count {
  font-variant-numeric: tabular-nums;
}

/* Schmal: Name und Knöpfe oben, ID und Farben darunter. */
@container (max-width: 559px) {
  .workflow-config .column-row {
    grid-template-columns: 16px minmax(0, 1fr) auto;
    grid-template-areas:
      'position title actions'
      '. meta color';
    row-gap: 4px;
  }

  .workflow-config .row-actions {
    justify-self: end;
  }
}

/* Status-Zuordnung: Status → Spalte, zwei Spalten, wo Platz ist. */
.workflow-config .mapping {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 8px 16px;
}

.workflow-config .mapping-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1.3fr);
  align-items: center;
  gap: 8px;
}

.workflow-config .mapping-row .status {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.workflow-config .mapping-row .status-name {
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.workflow-config .mapping-row code {
  color: var(--muted);
  border-color: transparent;
  background: transparent;
  padding: 0;
}

.workflow-config .mapping-row .ui-icon {
  width: 14px;
  height: 14px;
  color: var(--hidden);
}

.workflow-config .mapping-row select {
  min-width: 0;
  width: 100%;
}

/* Schalter: Haken mit Text, der Hinweis bündig unter dem Text. */
.workflow-config .toggle-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.workflow-config .toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.workflow-config .toggle input {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin: 0;
}

.workflow-config small.toggle-hint {
  padding-left: 24px;
  line-height: 1.5;
}

/* Fuß: Hinweis links, Knöpfe rechts. */
.workflow-config .footer-note {
  flex: 1 1 200px;
  min-width: 0;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.workflow-config .footer-note.error {
  color: var(--red);
}
</style>
