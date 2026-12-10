<script setup lang="ts">
/**
 * Die Spalten des Entwurfs in „Workflow konfigurieren“: Name, Farbe, Folge und
 * Entfernen. Jede Änderung geht als neuer Entwurf an den Dialog (`change`).
 * Eine Spalte, die bleiben muss, sagt sichtbar, warum.
 */
import { computed } from 'vue'
import { moveColumn, removeColumn } from '../../../../shared/workflow/config'
import type { ColumnColor, WorkflowConfig } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../frame/AppIcon.vue'
import ConfigColorPicker from './ConfigColorPicker.vue'
import { setColumnColor, setColumnTitle, usedStagesOf } from '../../workflow/config-dialog'
import { keepReason } from '../../workflow/config-form'

const props = defineProps<{ config: WorkflowConfig }>()
const emit = defineEmits<{ change: [config: WorkflowConfig] }>()

const workflow = useWorkflowStore()
const t = useMessages()

/** Spalten, in denen offene Tickets per `stage` stehen: Sie lassen sich nicht entfernen. */
const usedStages = computed(() => usedStagesOf(workflow.tickets))
/** Warum eine Spalte bleiben muss; steht sichtbar an der Zeile, der Knopf bleibt per Tab erreichbar (Bug 29). */
const reasonOf = (id: string) => keepReason(props.config, id, usedStages.value)

function remove(id: string): void {
  if (reasonOf(id)) return
  emit('change', removeColumn(props.config, id))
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

function setTitle(id: string, title: string): void {
  emit('change', setColumnTitle(props.config, id, title))
}

/** Unbekannte Töne ändern nichts (`setColumnColor`). */
function setColor(id: string, color: ColumnColor): void {
  const next = setColumnColor(props.config, id, color)
  if (next !== props.config) emit('change', next)
}

function move(id: string, by: -1 | 1): void {
  emit('change', moveColumn(props.config, id, by))
}
</script>

<template>
  <ol class="columns">
    <li v-for="(column, index) in config.columns" :key="column.id" class="column-row">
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
        <button
          type="button"
          class="icon-button"
          :disabled="index === 0"
          :aria-label="t.workflow.config.left(column.title)"
          :title="t.workflow.config.left(column.title)"
          @click="move(column.id, -1)"
        >
          <AppIcon name="left" />
        </button>
        <button
          type="button"
          class="icon-button"
          :disabled="index === config.columns.length - 1"
          :aria-label="t.workflow.config.right(column.title)"
          :title="t.workflow.config.right(column.title)"
          @click="move(column.id, 1)"
        >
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
          <svg
            class="ui-icon"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.45"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M4 6h12M8.5 6V4.5h3V6M5.5 6l.7 9.6a1 1 0 0 0 1 .9h5.6a1 1 0 0 0 1-.9L14.5 6M8.5 9v4.5m3-4.5v4.5" />
          </svg>
        </button>
      </div>
    </li>
  </ol>
</template>

<style scoped>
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
</style>
