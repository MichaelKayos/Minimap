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
import { REPO_TEMPLATES_PATH, templateFileName, type SessionTemplate, type TemplateEntry } from '../../../../shared/workflow/templates'
import { useMessages } from '../../i18n'
import { useWorkflowStore, type TemplateChoice } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import { NO_TEMPLATE_ID } from './no-template'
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

const workflow = useWorkflowStore()
const t = useMessages()
const words = computed(() => t.value.workflow.templates.picker)
const ids = { list: useId(), prompt: useId(), hint: useId() }
const list = useTemplateRef('list')

/** Ab zwei Dateien im Prompt spricht „Keine Vorlage“ von Dateien. */
const manyFiles = computed(() => (props.files ?? 1) > 1)
/** „Keine Vorlage“: leerer Prompt, gefüllt bleibt nur die Datei. */
const noTemplate = computed<SessionTemplate>(() => ({
  id: NO_TEMPLATE_ID,
  origin: 'builtin',
  name: words.value.none,
  description: manyFiles.value ? words.value.noneDescriptionFiles : words.value.noneDescription,
  entries: [props.entry],
  defaults: [],
  prompt: ''
}))
const templates = computed(() => [...(props.none ? [noTemplate.value] : []), ...workflow.templatesOf(props.entry)])
const standard = computed(() => workflow.defaultTemplate(props.entry))
const selectedId = ref((props.none ? NO_TEMPLATE_ID : undefined) ?? standard.value?.id ?? templates.value[0]?.id ?? '')
const selected = computed<SessionTemplate | undefined>(() => templates.value.find(({ id }) => id === selectedId.value) ?? templates.value[0])

/** Geänderte Texte je Vorlage: Wer zwischen Vorlagen wechselt, verliert nichts. */
const edits = ref<Record<string, string>>({})
const filled = computed(() => (selected.value ? workflow.fillTemplate(selected.value.prompt, props.subject) : ''))
const text = computed({
  get: () => (selected.value ? edits.value[selected.value.id] ?? filled.value : ''),
  set: (value: string) => {
    if (selected.value) edits.value = { ...edits.value, [selected.value.id]: value }
  }
})
const edited = computed(() => text.value !== filled.value)

/** Datei der Vorlage: im Repository, im Benutzerdatenordner oder keine (eingebaut). */
const file = computed(() => {
  const template = selected.value
  if (!template || template.origin === 'builtin') return undefined
  const name = templateFileName(template.id)
  return template.origin === 'repo' ? `${REPO_TEMPLATES_PATH}/${name}` : words.value.localPath(name)
})

/** Statt der Datei: „Keine Vorlage“ erklärt sich, sonst ist die Vorlage eingebaut. */
const withoutFile = computed(() => {
  if (selected.value?.id !== NO_TEMPLATE_ID) return words.value.originHint.builtin
  return manyFiles.value ? words.value.noneHintFiles : words.value.noneHint
})

const dialogTitle = computed(() => props.title ?? words.value.title)
const startText = computed(() => props.startLabel ?? words.value.start)

const isSelected = (template: SessionTemplate): boolean => template.id === selected.value?.id

/** Die Marken neben dem Namen: „Standard“ und die Herkunft; „Keine Vorlage“ hat keine. */
function chipsOf(template: SessionTemplate): { key: string; class: string; title?: string; text: string }[] {
  if (template.id === NO_TEMPLATE_ID) return []
  const origin = { key: 'origin', class: 'chip', title: words.value.originHint[template.origin], text: words.value.origin[template.origin] }
  if (template.id !== standard.value?.id) return [origin]
  return [{ key: 'standard', class: 'chip standard', text: words.value.standard }, origin]
}

/** Was mit dem Ticket geschieht; nur, wo es eines gibt. */
const move = computed(() => {
  const template = selected.value
  if (!template || props.subject.kind !== 'ticket') return undefined
  const target = workflow.moveOf(props.subject.ticket, template)
  return target ? words.value.moveTo(workflow.columnTitle(target)) : words.value.stays
})

function reset(): void {
  const id = selected.value?.id
  if (!id) return
  const { [id]: _dropped, ...rest } = edits.value
  edits.value = rest
}

/** Esc schließt die Auswahl und gilt damit als erledigt (siehe oben). */
function escape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.isComposing) return
  event.preventDefault()
  emit('close')
}

function start(withOptions = false): void {
  const template = selected.value
  if (!template) return
  emit('start', { template, ...(edited.value ? { text: text.value } : {}), ...(withOptions ? { withOptions } : {}) })
}

// Nach dem Rahmen (der das erste Feld fokussiert): Der Fokus steht auf der gewählten Vorlage.
onMounted(() => list.value?.querySelector<HTMLInputElement>('input:checked')?.focus())
</script>

<template>
  <WorkflowDialog class="template-picker" :title="dialogTitle" @close="emit('close')" @submit="start()" @keydown="escape">
    <p v-if="context" class="hint">{{ context }}</p>
    <div class="picker-body">
      <fieldset ref="list" class="template-list">
        <legend class="visually-hidden">{{ words.list }}</legend>
        <label v-for="template in templates" :key="template.id" class="template-option" :class="{ selected: isSelected(template) }">
          <input v-model="selectedId" type="radio" :name="ids.list" :value="template.id" />
          <span class="option-text">
            <span class="option-head">
              <span class="option-name">{{ template.name }}</span>
              <span v-for="chip in chipsOf(template)" :key="chip.key" :class="chip.class" :title="chip.title">{{ chip.text }}</span>
            </span>
            <span v-if="template.description" class="option-description">{{ template.description }}</span>
          </span>
        </label>
      </fieldset>
      <div v-if="selected" class="preview">
        <p class="preview-info">
          <span v-if="file" class="path">{{ file }}</span>
          <span v-else>{{ withoutFile }}</span>
          <span v-if="move"> · {{ move }}</span>
        </p>
        <label class="field prompt-field">
          <span class="caption">{{ words.prompt }}</span>
          <textarea :id="ids.prompt" v-model="text" rows="14" spellcheck="false" :aria-describedby="ids.hint"></textarea>
        </label>
        <small :id="ids.hint">{{ words.editHint }} <strong v-if="edited" class="edited">{{ words.edited }}</strong></small>
      </div>
    </div>
    <template #actions="{ keys }">
      <button type="button" class="button quiet side-action" :disabled="!edited" @click="reset">{{ words.reset }}</button>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd></button>
      <button v-if="optionsLabel" type="button" class="button with-options" :disabled="!selected" :title="words.optionsHint" @click="start(true)">
        {{ optionsLabel }}
      </button>
      <button type="submit" class="button primary" :disabled="!selected">
        <AppIcon name="play" /> {{ startText }} <kbd>{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style>
/* Liste und Vorschau nebeneinander: breiter als die übrigen Workflow-Dialoge. */
.workflow-dialog.template-picker {
  width: min(820px, calc(100vw - 24px));
}
</style>

<style scoped>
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

.preview-info {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.prompt-field textarea {
  min-height: 240px;
  line-height: 1.5;
  resize: vertical;
}

.edited {
  color: var(--text);
  font-weight: 600;
}

.side-action {
  margin-inline-end: auto;
}
</style>
