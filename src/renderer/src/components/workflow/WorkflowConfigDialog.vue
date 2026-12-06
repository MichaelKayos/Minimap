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
  <WorkflowDialog v-if="draft" :title="t.workflow.config.title" wide @close="emit('close')" @submit="save">
    <p class="hint">{{ t.workflow.config.intro(environmentName) }}</p>

    <h2>{{ t.workflow.config.folder }}</h2>
    <label class="field">
      <span class="caption">{{ t.workflow.config.root }}</span>
      <input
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
      <small id="workflow-root-state" :class="{ error: rootError }" role="status">
        <template v-if="rootProblem">
          {{ t.workflow.features.rootProblem(draft.root, rootProblem) }}
          <template v-if="rootProblem === 'missing'"> {{ t.workflow.features.missingRootHint }}</template>
        </template>
        <template v-else-if="rootChecked">{{ t.workflow.config.rootOk }}</template>
        <template v-else>{{ t.workflow.config.rootHint }}</template>
      </small>
    </label>

    <h2>{{ t.workflow.config.columns }}</h2>
    <ol class="columns">
      <li v-for="(column, index) in draft.columns" :key="column.id">
        <input
          :value="column.title"
          type="text"
          maxlength="40"
          required
          :aria-label="t.workflow.config.columnName(index + 1)"
          @input="setTitle(column.id, ($event.target as HTMLInputElement).value)"
        />
        <code class="column-id">{{ column.id }}</code>
        <select :value="column.color" :aria-label="t.workflow.config.columnColor(index + 1)" @change="setColor(column.id, ($event.target as HTMLSelectElement).value)">
          <option v-for="color in columnColors" :key="color" :value="color">{{ t.workflow.colors[color] }}</option>
        </select>
        <button type="button" class="icon-button" :disabled="index === 0" :aria-label="t.workflow.config.left(column.title)" :title="t.workflow.config.left(column.title)" @click="change(moveColumn(draft, column.id, -1))">
          <AppIcon name="left" />
        </button>
        <button type="button" class="icon-button" :disabled="index === draft.columns.length - 1" :aria-label="t.workflow.config.right(column.title)" :title="t.workflow.config.right(column.title)" @click="change(moveColumn(draft, column.id, 1))">
          <AppIcon name="right" />
        </button>
        <button
          type="button"
          class="icon-button"
          :disabled="!removable(column.id)"
          :aria-label="removable(column.id) ? t.workflow.config.remove(column.title) : t.workflow.config.removeBlocked(column.title)"
          :title="removable(column.id) ? t.workflow.config.remove(column.title) : t.workflow.config.removeBlocked(column.title)"
          @click="change(removeColumn(draft, column.id))"
        >
          <AppIcon name="close" />
        </button>
      </li>
    </ol>
    <div><button type="button" class="button" :disabled="draft.columns.length >= 12" @click="addColumn"><AppIcon name="plus" /> {{ t.workflow.config.addColumn }}</button></div>

    <h2>{{ t.workflow.config.mapping }}</h2>
    <div class="mapping">
      <label>
        <span class="caption">{{ t.workflow.config.fallback }}</span>
        <select :value="draft.fallback" @change="change({ ...draft, fallback: ($event.target as HTMLSelectElement).value })">
          <option v-for="column in openColumns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
        </select>
      </label>
      <label v-for="status in triageStatuses" :key="status">
        <code>{{ status }}</code>
        <select :value="draft.mapping[status]" @change="setMapping(status, ($event.target as HTMLSelectElement).value)">
          <option v-for="column in status === 'resolved' ? draft.columns : openColumns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
        </select>
      </label>
    </div>

    <h2>{{ t.workflow.config.session }}</h2>
    <label class="field">
      <span class="caption">{{ t.workflow.config.target }}</span>
      <select :value="draft.sessionTarget" @change="change({ ...draft, sessionTarget: ($event.target as HTMLSelectElement).value })">
        <option value="">{{ t.workflow.config.keepColumn }}</option>
        <option v-for="column in openColumns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
      </select>
    </label>
    <label class="field">
      <span class="caption">{{ t.workflow.config.prompt }}</span>
      <textarea :value="draft.prompt" rows="7" maxlength="10000" required @input="change({ ...draft, prompt: ($event.target as HTMLTextAreaElement).value })"></textarea>
      <small>{{ t.workflow.config.placeholders }}</small>
    </label>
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
    <label v-if="draft.featureSession" class="field">
      <span class="caption">{{ t.workflow.config.featurePrompt }}</span>
      <textarea :value="draft.featurePrompt" rows="7" maxlength="10000" required @input="change({ ...draft, featurePrompt: ($event.target as HTMLTextAreaElement).value })"></textarea>
      <small>{{ t.workflow.config.featurePlaceholders }}</small>
    </label>
    <label class="field">
      <span class="caption">{{ t.workflow.config.boardPrompt }}</span>
      <textarea :value="draft.boardPrompt" rows="6" maxlength="10000" required @input="change({ ...draft, boardPrompt: ($event.target as HTMLTextAreaElement).value })"></textarea>
      <small>{{ t.workflow.config.boardPlaceholders }}</small>
    </label>
    <p v-if="failure" class="error" role="alert">{{ failure }}</p>

    <template #actions>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.config.cancel }}</button>
      <button type="submit" class="button primary" :disabled="!valid || busy">{{ t.workflow.config.save }}</button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
}

.toggle-hint {
  display: block;
  margin: 2px 0 6px 26px;
  color: var(--muted);
}

.columns {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.columns li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto auto auto;
  align-items: center;
  gap: 6px;
}

.column-id {
  color: var(--muted);
  font-size: var(--text-s);
}

.mapping {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 8px 12px;
}

.mapping label {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

@media (max-width: 520px) {
  .columns li {
    grid-template-columns: minmax(0, 1fr) auto auto auto auto;
  }

  .column-id {
    display: none;
  }
}
</style>
