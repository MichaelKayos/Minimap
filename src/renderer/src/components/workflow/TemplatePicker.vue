<script setup lang="ts">
/**
 * Die Auswahl der Vorlage an einem Einstieg (session-templates/05): links die
 * Vorlagen des Einstiegs mit Herkunft („Repo“, „Lokal“, „Vorgabe“) und der
 * Markierung „Standard“, rechts der fertige Prompt mit eingesetzten
 * Platzhaltern, dazu Datei und Zielspalte. Der Text lässt sich für genau
 * diese Session ändern; die Vorlage bleibt, wie sie ist. Geänderte Texte
 * bleiben je Vorlage stehen, solange der Dialog offen ist.
 *
 * Der Aufrufer hängt den Dialog an `body` (Teleport): Aus „Neues Ticket“
 * geöffnet, liegt er dann über diesem Dialog, und weder Strg+Enter noch das
 * Abschicken erreichen dessen Formular. Esc schließt nur ihn und ist danach
 * verbraucht (`preventDefault`): Wer darunter auf Esc hört, etwa das Raster,
 * lässt es liegen.
 *
 * Für eine Session ohne Feature (session-templates/07 und 08) startet die
 * Auswahl nicht selbst: Der Aufrufer nennt den Knopf „Weiter“ und öffnet mit
 * der Wahl den Dialog „Neue Session“. Mit `none` steht dort „Keine Vorlage“
 * an erster Stelle und ist vorgewählt; gewählt kommt sie als Vorlage mit
 * leerem Prompt (`NO_TEMPLATE_ID`), die beim Füllen nur die Datei ergibt.
 *
 * Mit `optionsLabel` steht neben dem Start ein zweiter Knopf, „Mit Optionen…“
 * (session-templates/11): Er gibt dieselbe Wahl mit `withOptions` weiter, und
 * der Aufrufer öffnet damit den Dialog „Neue Session“ statt gleich zu starten.
 * Strg+Enter bleibt beim Start: Der Rahmen schickt den Knopf mit `type="submit"` ab.
 */
import { computed, onMounted, ref, useId, useTemplateRef } from 'vue'
import type { PromptSubject } from '../../../../shared/workflow/prompt'
import type { SessionTemplate, TemplateEntry } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import type { TemplateChoice } from '../../workflow/template-picker'
import AppIcon from '../ui/AppIcon.vue'
import {
  closesPicker,
  initialSelection,
  manyFiles,
  mixedOrigins,
  moveInfo,
  noTemplateOf,
  pickedOf,
  pickerTemplates,
  selectedOf,
  templateChips,
  templateFilePath,
  textOf,
  withEdit,
  withoutEdit,
  type TemplateChip
} from '../../workflow/template-picker'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{
  entry: TemplateEntry
  subject: PromptSubject
  /** Worum es geht, unter dem Titel („Für #04 Vier“). */
  context?: string | undefined
  /** Beschriftung des Starts; in den Anlegen-Dialogen „Anlegen und Session starten“. */
  startLabel?: string | undefined
  /** Titel statt „Session mit Vorlage starten“. */
  title?: string | undefined
  /** „Keine Vorlage“ an erster Stelle anbieten und vorwählen. */
  none?: boolean | undefined
  /** So viele Dateien nennt der Prompt; ab zwei spricht „Keine Vorlage“ von Dateien (session-templates/10). */
  files?: number | undefined
  /** Beschriftung des zweiten Knopfs „Mit Optionen…“; ohne sie gibt es ihn nicht. */
  optionsLabel?: string | undefined
}>()
const emit = defineEmits<{ close: []; start: [choice: TemplateChoice] }>()

const board = useWorkflowStateStore()
const workflowTemplates = useWorkflowTemplatesStore()
const t = useMessages()
const words = computed(() => t.value.workflow.templates.picker)
const ids = { list: useId(), prompt: useId() }
const list = useTemplateRef('list')

/** „Keine Vorlage“: leerer Prompt, gefüllt bleibt nur die Datei. */
const noTemplate = computed<SessionTemplate>(() =>
  noTemplateOf(
    props.entry,
    words.value.none,
    manyFiles(props.files) ? words.value.noneDescriptionFiles : words.value.noneDescription
  )
)
const templates = computed(() =>
  pickerTemplates(props.none, noTemplate.value, workflowTemplates.templatesOf(props.entry))
)
const standard = computed(() => workflowTemplates.defaultTemplate(props.entry))
const selectedId = ref(initialSelection(props.none, standard.value, templates.value))
const selected = computed<SessionTemplate | undefined>(() => selectedOf(templates.value, selectedId.value))

/** Geänderte Texte je Vorlage: Wer zwischen Vorlagen wechselt, verliert nichts. */
const edits = ref<Record<string, string>>({})
const filled = computed(() =>
  selected.value ? workflowTemplates.fillTemplate(selected.value.prompt, props.subject) : ''
)
const text = computed({
  get: () => textOf(edits.value, selected.value, filled.value),
  set: (value: string) => {
    if (selected.value) edits.value = withEdit(edits.value, selected.value.id, value)
  }
})
const edited = computed(() => text.value !== filled.value)

/** Datei der Vorlage: im Repository, im Benutzerdatenordner oder keine (eingebaut). */
const file = computed(() =>
  selected.value ? templateFilePath(selected.value.origin, selected.value.id, words.value.localPath) : undefined
)

const dialogTitle = computed(() => props.title ?? words.value.title)
const startText = computed(() => props.startLabel ?? words.value.start)

const isSelected = (template: SessionTemplate): boolean => template.id === selected.value?.id

/** Die Marken neben dem Namen (`templateChips`); die Herkunft nur bei gemischter Liste. */
const showOrigin = computed(() => mixedOrigins(templates.value))
const chipsOf = (template: SessionTemplate): TemplateChip[] =>
  templateChips(template, standard.value?.id, words.value, showOrigin.value)

/** Was mit dem Ticket geschieht; nur, wo es eines gibt. */
const move = computed(() => {
  const template = selected.value
  if (!template || props.subject.kind !== 'ticket') return undefined
  const info = moveInfo(workflowTemplates.moveOf(props.subject.ticket, template))
  return info.kind === 'moves' ? words.value.moveTo(board.columnTitle(info.target)) : words.value.stays
})

function reset(): void {
  const id = selected.value?.id
  if (id) edits.value = withoutEdit(edits.value, id)
}

/** Esc schließt die Auswahl und gilt damit als erledigt (siehe oben). */
function escape(event: KeyboardEvent): void {
  if (!closesPicker(event)) return
  event.preventDefault()
  emit('close')
}

function start(withOptions = false): void {
  const template = selected.value
  if (template) emit('start', pickedOf(template, text.value, edited.value, withOptions))
}

// Nach dem Rahmen (der das erste Feld fokussiert): Der Fokus steht auf der gewählten Vorlage.
onMounted(() => list.value?.querySelector<HTMLInputElement>('input:checked')?.focus())
</script>

<template>
  <WorkflowDialog
    class="template-picker"
    :title="dialogTitle"
    @close="emit('close')"
    @submit="start()"
    @keydown="escape"
  >
    <p v-if="context" class="hint">{{ context }}</p>
    <div class="picker-body">
      <fieldset ref="list" class="template-list">
        <legend class="visually-hidden">{{ words.list }}</legend>
        <label
          v-for="template in templates"
          :key="template.id"
          class="template-option"
          :class="{ selected: isSelected(template) }"
        >
          <input v-model="selectedId" type="radio" :name="ids.list" :value="template.id" />
          <span class="option-text">
            <span class="option-head">
              <span class="option-name">{{ template.name }}</span>
              <span v-for="chip in chipsOf(template)" :key="chip.key" :class="chip.class" :title="chip.title">{{
                chip.text
              }}</span>
            </span>
            <span v-if="template.description" class="option-description">{{ template.description }}</span>
          </span>
        </label>
      </fieldset>
      <div v-if="selected" class="preview">
        <p v-if="file || move" class="preview-info">
          <span v-if="file" class="path">{{ file }}</span>
          <span v-if="file && move"> · </span>
          <span v-if="move">{{ move }}</span>
        </p>
        <div class="field prompt-field">
          <div class="prompt-head">
            <label class="caption" :for="ids.prompt">{{ words.prompt }}</label>
            <template v-if="edited">
              <span class="edited">{{ words.edited }}</span>
              <button type="button" class="button quiet reset" @click="reset">{{ words.reset }}</button>
            </template>
          </div>
          <textarea :id="ids.prompt" v-model="text" rows="10" spellcheck="false"></textarea>
        </div>
      </div>
    </div>
    <template #actions="{ keys }">
      <button type="button" class="button quiet" @click="emit('close')">
        {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <button
        v-if="optionsLabel"
        type="button"
        class="button with-options"
        :disabled="!selected"
        :title="words.optionsHint"
        @click="start(true)"
      >
        {{ optionsLabel }}
      </button>
      <button type="submit" class="button primary" :disabled="!selected">
        <AppIcon name="play" /> {{ startText }} <kbd>{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
/* Liste und Vorschau nebeneinander: breiter als die übrigen Workflow-Dialoge. */
.workflow-dialog.template-picker {
  width: min(820px, calc(100vw - 24px));
}

.picker-body {
  display: grid;
  grid-template-columns: minmax(180px, 240px) minmax(0, 1fr);
  gap: 14px;
  min-height: 0;
}

@media (max-width: 640px) {
  .picker-body {
    grid-template-columns: minmax(0, 1fr);
  }
}

.template-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.template-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.template-option:hover {
  background: var(--hover);
}

.template-option.selected {
  background: var(--selected);
  border-color: var(--line);
}

.template-option input {
  flex-shrink: 0;
  margin: 3px 0 0;
}

.option-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.option-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
}

.option-name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.option-description {
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.4;
}

/* Kleine Marken: Herkunft und Standard, ohne Farbe eines Zustands. */
.chip {
  padding: 0 5px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.chip.standard {
  color: var(--text);
  border-color: var(--line-strong);
}

.preview {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

/* Das Textfeld füllt die Höhe der Spalte: Die Liste bestimmt sie, nicht leere Zeilen. */
.prompt-field {
  display: flex;
  flex-grow: 1;
  flex-direction: column;
  min-height: 0;
}

.prompt-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 26px;
}

.preview-info {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.prompt-field textarea {
  flex: 1;
  min-height: 200px;
  line-height: 1.5;
  resize: vertical;
}

.edited {
  margin-inline-start: auto;
  color: var(--muted);
  font-size: var(--text-s);
}

.reset {
  min-height: 26px;
  padding: 3px 8px;
  font-size: var(--text-s);
}
</style>
