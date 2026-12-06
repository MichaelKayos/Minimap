<script setup lang="ts">
/**
 * „Workflow konfigurieren“: Basisordner, Spalten, Status-Zuordnung und
 * Session-Vorlage (.scratch/ai-workflow/issues/04-workflow-je-umgebung-konfigurieren.md).
 * Geändert wird ein Entwurf; erst „Übernehmen“ speichert.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import { changeResolvedColumn, moveColumn, newColumnId, removeColumn } from '../../../../shared/workflow/config'
import { columnColors, triageStatuses, type RootProblem, type TriageStatus, type WorkflowConfig } from '../../../../shared/workflow/model'
import { relativePath } from '../../../../shared/workflow/paths'
import { api } from '../../app/api'
import { useMessages } from '../../i18n'
import { errorText } from '../../readable-error'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const workflow = useWorkflowStore()
const terminals = useTerminalsStore()
const t = useMessages()

const draft = shallowRef<WorkflowConfig | undefined>(workflow.config && structuredClone(workflow.config))
const environmentName = ref('')
void api.app.environment().then((environment) => (environmentName.value = environment?.name ?? ''))
const busy = ref(false)
const failure = ref<string>()

/** Mehr Spalten nimmt der Dialog nicht an. */
const maxColumns = 12

function change(next: WorkflowConfig): void {
  draft.value = next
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
const removable = (id: string): boolean =>
  !!draft.value && id !== draft.value.mapping.resolved && draft.value.columns.length > 2 && !usedStages.value.includes(id)

const openColumns = computed(() => draft.value?.columns.filter(({ id }) => id !== draft.value?.mapping.resolved) ?? [])

function setTitle(id: string, title: string): void {
  if (!draft.value) return
  change({ ...draft.value, columns: draft.value.columns.map((column) => (column.id === id ? { ...column, title } : column)) })
}

function setColor(id: string, color: string): void {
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
  !!draft.value && rootChecked.value && !rootError.value && draft.value.columns.every(({ title }) => title.trim()) && !!draft.value.prompt.trim() && (!draft.value.featureSession || !!draft.value.featurePrompt.trim()) && !!draft.value.boardPrompt.trim())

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
  if (!config.prompt.trim() || (config.featureSession && !config.featurePrompt.trim()) || !config.boardPrompt.trim()) return texts.blockedPrompt
  return undefined
})

/** Der Hinweis zu den Platzhaltern, zerlegt: `{{…}}` erscheint als Code. */
function placeholderParts(text: string): { text: string; token: boolean }[] {
  return text.split(/(\{\{[^}]+\}\})/).filter(Boolean).map((part) => ({ text: part, token: /^\{\{[^}]+\}\}$/.test(part) }))
}

async function save(): Promise<void> {
  if (!draft.value || !valid.value || busy.value) return
  busy.value = true
  failure.value = undefined
  try {
    const result = await api.workflow.saveConfig({ ...draft.value, root: relativePath(draft.value.root) ?? draft.value.root })
    if (result.kind === 'invalid') {
      rootProblem.value = result.problem
      return
    }
    workflow.config = result.config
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
  <WorkflowDialog v-if="draft" class="workflow-config" :title="t.workflow.config.title" wide @close="emit('close')" @submit="save">
    <p class="hint intro">{{ t.workflow.config.intro(environmentName) }}</p>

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
          :class="{ error: rootError, warn: rootProblem === 'missing', ok: rootChecked && !rootProblem }"
          role="status"
        >
          <template v-if="rootProblem">
            {{ t.workflow.features.rootProblem(draft.root, rootProblem) }}
            <template v-if="rootProblem === 'missing'"> {{ t.workflow.features.missingRootHint }}</template>
          </template>
          <template v-else-if="rootChecked">{{ t.workflow.config.rootOk }}</template>
          <template v-else>{{ t.workflow.config.rootHint }}</template>
        </small>
      </div>
    </section>

    <section class="group" aria-labelledby="workflow-config-columns">
      <div class="group-heading">
        <h2 id="workflow-config-columns">{{ t.workflow.config.columns }}</h2>
        <p class="hint">{{ t.workflow.config.columnsHint }}</p>
      </div>
      <ol class="columns">
        <li v-for="(column, index) in draft.columns" :key="column.id" class="column-row" :class="`color-${column.color}`">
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
            <span v-if="column.id === draft.mapping.resolved" class="closed-mark" :title="t.workflow.config.closedColumn">
              <AppIcon name="check" /><span class="visually-hidden">{{ t.workflow.config.closedColumn }}</span>
            </span>
          </span>
          <div class="swatches" role="radiogroup" :aria-label="t.workflow.config.columnColor(index + 1)">
            <input
              v-for="color in columnColors"
              :key="color"
              class="swatch"
              :class="`color-${color}`"
              type="radio"
              :name="`workflow-column-color-${column.id}`"
              :value="color"
              :checked="column.color === color"
              :aria-label="t.workflow.colors[color]"
              :title="t.workflow.colors[color]"
              @change="setColor(column.id, color)"
            />
          </div>
          <div class="row-actions">
            <button type="button" class="icon-button" :disabled="index === 0" :aria-label="t.workflow.config.left(column.title)" :title="t.workflow.config.left(column.title)" @click="change(moveColumn(draft, column.id, -1))">
              <AppIcon name="left" />
            </button>
            <button type="button" class="icon-button" :disabled="index === draft.columns.length - 1" :aria-label="t.workflow.config.right(column.title)" :title="t.workflow.config.right(column.title)" @click="change(moveColumn(draft, column.id, 1))">
              <AppIcon name="right" />
            </button>
            <button
              type="button"
              class="icon-button remove"
              :disabled="!removable(column.id)"
              :aria-label="removable(column.id) ? t.workflow.config.remove(column.title) : t.workflow.config.removeBlocked(column.title)"
              :title="removable(column.id) ? t.workflow.config.remove(column.title) : t.workflow.config.removeBlocked(column.title)"
              @click="change(removeColumn(draft, column.id))"
            >
              <AppIcon name="close" />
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
        <p class="hint">{{ t.workflow.config.mappingHint }}</p>
      </div>
      <label class="field">
        <span class="caption">{{ t.workflow.config.fallback }}</span>
        <select :value="draft.fallback" @change="change({ ...draft, fallback: ($event.target as HTMLSelectElement).value })">
          <option v-for="column in openColumns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
        </select>
      </label>
      <div class="mapping">
        <label v-for="status in triageStatuses" :key="status" class="mapping-row">
          <code class="status">{{ status }}</code>
          <AppIcon name="arrow" />
          <select :value="draft.mapping[status]" @change="setMapping(status, ($event.target as HTMLSelectElement).value)">
            <option v-for="column in status === 'resolved' ? draft.columns : openColumns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
          </select>
        </label>
      </div>
    </section>

    <section class="group" aria-labelledby="workflow-config-session">
      <h2 id="workflow-config-session">{{ t.workflow.config.session }}</h2>

      <div class="subgroup">
        <h3>{{ t.workflow.config.sessionTicket }}</h3>
        <label class="field">
          <span class="caption">{{ t.workflow.config.target }}</span>
          <select :value="draft.sessionTarget" @change="change({ ...draft, sessionTarget: ($event.target as HTMLSelectElement).value })">
            <option value="">{{ t.workflow.config.keepColumn }}</option>
            <option v-for="column in openColumns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
          </select>
        </label>
        <div class="field">
          <label class="caption" for="workflow-prompt">{{ t.workflow.config.prompt }}</label>
          <textarea
            id="workflow-prompt"
            class="template"
            :value="draft.prompt"
            rows="7"
            maxlength="10000"
            required
            :aria-invalid="!draft.prompt.trim()"
            aria-describedby="workflow-prompt-placeholders"
            @input="change({ ...draft, prompt: ($event.target as HTMLTextAreaElement).value })"
          ></textarea>
          <small id="workflow-prompt-placeholders" class="placeholders">
            <template v-for="(part, index) in placeholderParts(t.workflow.config.placeholders)" :key="index"><code v-if="part.token">{{ part.text }}</code><template v-else>{{ part.text }}</template></template>
          </small>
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
      </div>

      <div class="subgroup">
        <h3>{{ t.workflow.config.sessionFeature }}</h3>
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
        <div v-if="draft.featureSession" class="field">
          <label class="caption" for="workflow-feature-prompt">{{ t.workflow.config.featurePrompt }}</label>
          <textarea
            id="workflow-feature-prompt"
            class="template"
            :value="draft.featurePrompt"
            rows="7"
            maxlength="10000"
            required
            :aria-invalid="!draft.featurePrompt.trim()"
            aria-describedby="workflow-feature-prompt-placeholders"
            @input="change({ ...draft, featurePrompt: ($event.target as HTMLTextAreaElement).value })"
          ></textarea>
          <small id="workflow-feature-prompt-placeholders" class="placeholders">
            <template v-for="(part, index) in placeholderParts(t.workflow.config.featurePlaceholders)" :key="index"><code v-if="part.token">{{ part.text }}</code><template v-else>{{ part.text }}</template></template>
          </small>
        </div>
      </div>

      <div class="subgroup">
        <h3>{{ t.workflow.config.sessionBoard }}</h3>
        <div class="field">
          <label class="caption" for="workflow-board-prompt">{{ t.workflow.config.boardPrompt }}</label>
          <textarea
            id="workflow-board-prompt"
            class="template"
            :value="draft.boardPrompt"
            rows="6"
            maxlength="10000"
            required
            :aria-invalid="!draft.boardPrompt.trim()"
            aria-describedby="workflow-board-prompt-placeholders"
            @input="change({ ...draft, boardPrompt: ($event.target as HTMLTextAreaElement).value })"
          ></textarea>
          <small id="workflow-board-prompt-placeholders" class="placeholders">
            <template v-for="(part, index) in placeholderParts(t.workflow.config.boardPlaceholders)" :key="index"><code v-if="part.token">{{ part.text }}</code><template v-else>{{ part.text }}</template></template>
          </small>
        </div>
      </div>
    </section>

    <template #actions>
      <!-- Was das Übernehmen aufhält, steht neben dem Knopf: Der Fuß bleibt beim Scrollen sichtbar. -->
      <p v-if="failure" class="footer-note error" role="alert">{{ failure }}</p>
      <p v-else-if="blocker" class="footer-note">{{ blocker }}</p>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.config.cancel }}</button>
      <button type="submit" class="button primary" :disabled="!valid || busy">{{ t.workflow.config.save }}</button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
/*
 * Nur diese Instanz des gemeinsamen Rahmens: Kopf und Fuß bleiben stehen,
 * nur die Felder scrollen. So verdeckt nichts ein Feld, und „Übernehmen“
 * ist auch bei langen Vorlagen erreichbar. WorkflowDialog.vue bleibt unverändert.
 */
.workflow-config {
  overflow: hidden;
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

/* Einleitung: ein ruhiges Band unter dem Titel. */
.workflow-config .intro {
  padding: 12px 16px;
  background: var(--inset);
  border-bottom: 1px solid var(--line);
  line-height: 1.5;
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

.workflow-config .subgroup {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Mit dem Abstand der Gruppe ergibt das 24px zwischen den Teilen. */
.workflow-config .subgroup + .subgroup {
  margin-top: 12px;
}

.workflow-config .subgroup h3 {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

/* Basisordner: Pfad in Mono, der Zustand mit Punkt in seiner Farbe. */
.workflow-config .field .root-input {
  font-family: var(--mono);
  font-size: var(--text-m);
}

.workflow-config small.root-state {
  line-height: 1.5;
}

.workflow-config small.root-state:is(.ok, .warn, .error)::before {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  vertical-align: 1px;
  background: currentColor;
  border-radius: var(--radius-round);
}

.workflow-config small.root-state.ok {
  color: var(--green);
}

.workflow-config small.root-state.warn {
  color: var(--amber);
}

.workflow-config small.root-state.error {
  color: var(--red);
}

/* Spalten: eine Zeile je Spalte, links ein Streifen in ihrer Farbe. */
.workflow-config .columns {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.color-slate { --stage-color: var(--muted); }
.color-violet { --stage-color: var(--violet); }
.color-blue { --stage-color: var(--blue); }
.color-amber { --stage-color: var(--amber); }
.color-teal { --stage-color: var(--teal); }
.color-green { --stage-color: var(--green); }

.workflow-config .column-row {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto auto auto;
  grid-template-areas: 'position title meta swatches actions';
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  box-shadow: inset 3px 0 0 var(--stage-color);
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
  align-items: center;
  gap: 4px;
  width: 112px;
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

/* Die Spalte für geschlossene Tickets (`resolved`). */
.workflow-config .closed-mark {
  display: inline-flex;
  flex-shrink: 0;
  color: var(--green);
}

/* Farbfelder: eine Radiogruppe, Pfeiltasten wechseln. Gewählt hat einen Ring, nicht nur Farbe. */
.workflow-config .swatches {
  grid-area: swatches;
  display: flex;
  align-items: center;
  gap: 6px;
}

.workflow-config .swatches input.swatch {
  appearance: none;
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  margin: 0;
  background: var(--stage-color);
  border: 2px solid var(--surface);
  border-radius: var(--radius-round);
  box-shadow: 0 0 0 1px var(--line);
  cursor: pointer;
  outline-offset: 2px;
}

.workflow-config .swatches input.swatch:hover {
  box-shadow: 0 0 0 1px var(--line-hover);
}

.workflow-config .swatches input.swatch:checked {
  box-shadow: 0 0 0 2px var(--text);
}

.workflow-config .row-actions {
  grid-area: actions;
  display: flex;
  align-items: center;
}

.workflow-config .row-actions .remove:hover:not(:disabled) {
  color: var(--red);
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
      '. meta swatches';
    row-gap: 6px;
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
  font-size: var(--text-s);
  overflow-wrap: anywhere;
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

/* Vorlagen: Mono, damit Platzhalter ins Auge fallen. */
.workflow-config .field textarea.template {
  font-family: var(--mono);
  font-size: var(--text-m);
  line-height: 1.5;
}

.workflow-config small.placeholders {
  line-height: 1.8;
}

.workflow-config .placeholders code {
  padding: 0 4px;
  color: var(--text);
  font-size: var(--text-s);
  white-space: nowrap;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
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
