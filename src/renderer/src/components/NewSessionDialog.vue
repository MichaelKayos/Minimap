<script setup lang="ts">
import { computed, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import {
  type ClaudeDefaults,
  type Effort,
  type FolderList,
  type Model,
  type NewSessionRequest,
  type PermissionMode
} from '../../../shared/new-session'
import { api } from '../app/api'
import { useMessages } from '../i18n'
import { differsFromStandard, newSessionOptions } from '../new-session-options'
import { readableError, type ReadableError } from '../readable-error'
import { shortcutsFor } from '../shortcuts'
import AppIcon from './AppIcon.vue'
import ErrorDetails from './ErrorDetails.vue'
import FolderSearch from './FolderSearch.vue'
import { reportError } from '../report-error'
import type { DialogPreset, TicketLink } from '../stores/terminals'

/**
 * Der Dialog „Neue Session“, als Fenster über dem Raster. Mit `preset` für ein
 * Ticket vorbefüllt, oder nur mit dem Prompt einer Vorlage (Session ohne Feature).
 */
const props = defineProps<{ preset?: DialogPreset | undefined }>()
const emit = defineEmits<{ cancel: []; start: [request: NewSessionRequest, ticket?: TicketLink] }>()

const dialog = useTemplateRef('dialog')
const folderSearch = useTemplateRef('folderSearch')

/** `''` steht in jeder Auswahl für „Standard“. */
const input = reactive({
  folder: '',
  model: '' as Model | '',
  effort: '' as Effort | '',
  permissionMode: '' as PermissionMode | '',
  // Jedes Mal leer, außer aus einem Ticket.
  name: props.preset?.name ?? '',
  prompt: props.preset?.prompt ?? ''
})
/** Das Ticket wechselt beim Start in die Zielspalte. */
const moveTicket = ref(props.preset?.ticket?.defaultMove ?? false)
const environmentName = ref('')
const folders = ref<FolderList>()
const defaults = ref<ClaudeDefaults>({})
/** Erst mit den gemerkten Werten darf der Dialog starten. */
const ready = ref(false)
const failure = ref<ReadableError>()
const shortcut = shortcutsFor(api.host)
/**
 * Mit Ticket-Vorgabe zählen Ticket und Auftrag: Modell, Aufwand und Rechte
 * stehen eingeklappt in einer Zeile, die sich aufklappen lässt (workflow-board/38).
 * Mit einem Prompt aus einer Vorlage ohne Ticket bleiben sie offen.
 */
const optionsOpen = ref(!props.preset?.ticket)

const t = useMessages()
/** Werte für `claude`, in jeder Sprache gleich; nur die Beschriftung folgt ihr. */
const options = computed(() => newSessionOptions(t.value, defaults.value))

// Die Einstellungen eines Projekts hängen am Startordner, der Effort auch am
// Model. Erst wenn die gemerkte Wahl da ist, steht beides fest.
watch(
  [ready, () => input.folder, () => input.model],
  async ([isReady, folder, model], _previous, onCleanup) => {
    if (!isReady) return
    let outdated = false
    onCleanup(() => (outdated = true))
    defaults.value = {}
    const found = await api
      .newSession.claudeDefaults({ folder, model: model || undefined })
      .catch((error: unknown) => {
        reportError('Claude-Einstellungen lesen', error)
        return {}
      })
    if (!outdated) defaults.value = found
  }
)

async function load(): Promise<void> {
  const [form, environment] = await Promise.all([
    api.newSession.form(),
    api.app.environment()
  ])
  environmentName.value = environment?.name ?? ''
  input.folder = form.choices.folder
  input.model = form.choices.model ?? ''
  input.effort = form.choices.effort ?? ''
  input.permissionMode = form.choices.permissionMode ?? ''
  ready.value = true
}

onMounted(() => {
  dialog.value!.showModal()
  load().catch((error: unknown) => (failure.value = readableError(error)))
  api
    .newSession.folders()
    .then((list) => (folders.value = list))
    .catch((error: unknown) => (failure.value = readableError(error)))
})

/** Die eingeklappte Zeile: „Standard · Standard · Standard“, sonst die Namen der Wahl. */
const optionSummary = computed(() => {
  const text = t.value.sessionDialogs.newSession
  const name = <Value extends string>(list: { value: Value | ''; label: string }[], value: Value | ''): string =>
    value ? list.find((option) => option.value === value)?.label ?? value : text.standardShort
  return [
    name(options.value.models, input.model),
    name(options.value.efforts, input.effort),
    name(options.value.permissionModes, input.permissionMode)
  ].join(' · ')
})
/** „Alles erlauben“ bleibt auch eingeklappt rot sichtbar. */
const bypass = computed(() => input.permissionMode === 'bypassPermissions')

/** Weicht die Wahl im Dialog vom Standard ab, lässt sie sich zurücksetzen (U10). */
const changed = computed(() => differsFromStandard({
  folder: input.folder,
  model: input.model || undefined,
  effort: input.effort || undefined,
  permissionMode: input.permissionMode || undefined
}))

/** Zurück auf „Standard“, auch für den Schnellstart: Die gemerkte Wahl ist vergessen. */
async function reset(): Promise<void> {
  input.folder = ''
  input.model = ''
  input.effort = ''
  input.permissionMode = ''
  await api.newSession.resetChoices().catch((error: unknown) => (failure.value = readableError(error)))
}

function submit(): void {
  if (!ready.value || !folderSearch.value?.settle()) return
  emit('start', {
    folder: input.folder,
    model: input.model || undefined,
    effort: input.effort || undefined,
    permissionMode: input.permissionMode || undefined,
    name: input.name,
    prompt: input.prompt
  }, props.preset?.ticket ? {
    path: props.preset.ticket.path,
    stage: moveTicket.value ? props.preset.ticket.moveTo?.id : undefined
  } : props.preset?.link)
}

function keydown(event: KeyboardEvent): void {
  if (event.key !== 'Enter' || !event[shortcut.modifier]) return
  event.preventDefault()
  if (!event.repeat && !event.isComposing) submit()
}
</script>

<template>
  <!--
    Ein modales <dialog>: Das Raster dahinter ist so lange nicht bedienbar.
    Esc löst „cancel“ aus. Schließt der Browser ohne dieses Ereignis, zählt
    „close“. Ein Klick daneben schließt nicht, sonst ginge der Text verloren.
  -->
  <dialog
    ref="dialog"
    class="new-session-dialog"
    aria-labelledby="new-session-title"
    @cancel.prevent="$emit('cancel')"
    @close="$emit('cancel')"
    @keydown="keydown"
  >
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="new-session-title">{{ t.sessionDialogs.newSession.title }}</h1>
        <!-- Was die Session mit dem Ticket tut: „Triagieren · #02“ (workflow-board/32). -->
        <p v-if="preset?.ticket?.phase" class="subtitle">
          {{ t.workflow.start.subtitle(preset.ticket.phase.action, preset.ticket.label) }}
        </p>
      </div>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="$emit('cancel')">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="fields">
      <div v-if="preset?.ticket" class="ticket-preset">
        <p v-if="preset.ticket.phase" class="phase-explain">{{ preset.ticket.phase.explain }}</p>
        <p class="ticket-path"><AppIcon name="file" /> <span>{{ t.workflow.start.preset(preset.ticket.label) }} · <code>{{ preset.ticket.path }}</code></span></p>
        <p v-if="preset.ticket.alreadyLinked" class="linked-notice">{{ t.workflow.start.alreadyLinked }}</p>
      </div>
      <div v-if="failure" class="failure" role="alert">
        {{ failure.text }}
        <ErrorDetails :error="failure" />
      </div>

      <!-- Aus einem Ticket: erst Name und Auftrag, das Übrige darunter. -->
      <template v-if="preset">
        <label class="field">
          <span class="caption">{{ t.sessionDialogs.newSession.name }} <small>{{ t.sessionDialogs.newSession.optional }}</small></span>
          <input v-model="input.name" type="text" autocomplete="off" />
        </label>

        <label class="field">
          <span class="caption">{{ t.sessionDialogs.newSession.prompt }} <small>{{ t.sessionDialogs.newSession.optional }}</small></span>
          <textarea v-model="input.prompt" rows="9" autofocus></textarea>
        </label>

        <!-- Nur wenn die Session das Ticket nach rechts bringt (`sessionMove`). -->
        <label v-if="preset.ticket?.moveTo" class="move-ticket">
          <input v-model="moveTicket" type="checkbox" />
          {{ t.workflow.start.move(preset.ticket.moveTo.title) }}
        </label>
      </template>

      <div class="field">
        <span class="caption">{{ t.sessionDialogs.newSession.folder }}</span>
        <FolderSearch
          ref="folderSearch"
          v-model="input.folder"
          :list="folders"
          :environment-name="environmentName"
        />
      </div>

      <button
        v-if="preset?.ticket"
        type="button"
        class="options-summary"
        aria-controls="new-session-options"
        :aria-expanded="optionsOpen"
        @click="optionsOpen = !optionsOpen"
      >
        <span class="caption">{{ t.sessionDialogs.newSession.options }}</span>
        <span class="summary-values" :class="{ danger: bypass }">{{ optionSummary }}</span>
        <span class="summary-toggle">– {{ optionsOpen ? t.sessionDialogs.newSession.collapse : t.sessionDialogs.newSession.change }}</span>
      </button>

      <div v-show="optionsOpen" id="new-session-options" class="options">
        <div class="pair">
          <label class="field">
            <span class="caption">{{ t.sessionDialogs.newSession.model }}</span>
            <select v-model="input.model">
              <option v-for="option in options.models" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </label>
          <label class="field">
            <span class="caption">{{ t.sessionDialogs.newSession.effort }}</span>
            <select v-model="input.effort">
              <option v-for="option in options.efforts" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </label>
        </div>

        <!-- Eine native Auswahlliste könnte bypassPermissions nicht in Rot darstellen. -->
        <fieldset class="field">
          <legend class="caption">{{ t.sessionDialogs.newSession.permissionMode }}</legend>
          <div class="modes">
            <label
              v-for="option in options.permissionModes"
              :key="option.value"
              :class="{ danger: option.value === 'bypassPermissions' }"
            >
              <input v-model="input.permissionMode" type="radio" name="permission-mode" :value="option.value" />
              <span class="mode">
                <span class="mode-name">
                  {{ option.label }}
                  <code v-if="option.value">{{ option.value }}</code>
                  <span v-if="option.warning">{{ option.warning }}</span>
                </span>
                <small v-if="option.explanation" class="mode-explanation">{{ option.explanation }}</small>
              </span>
            </label>
          </div>
        </fieldset>
      </div>

      <template v-if="!preset">
        <label class="field">
          <span class="caption">{{ t.sessionDialogs.newSession.name }} <small>{{ t.sessionDialogs.newSession.optional }}</small></span>
          <input v-model="input.name" type="text" autocomplete="off" />
        </label>

        <label class="field">
          <span class="caption">{{ t.sessionDialogs.newSession.prompt }} <small>{{ t.sessionDialogs.newSession.optional }}</small></span>
          <textarea v-model="input.prompt" rows="3" autofocus></textarea>
        </label>
      </template>
    </div>

    <div class="actions">
      <button
        v-if="changed"
        type="button"
        class="button quiet reset"
        :title="t.sessionDialogs.newSession.resetHint"
        aria-describedby="new-session-reset-hint"
        @click="reset"
      >
        {{ t.sessionDialogs.newSession.reset }}
      </button>
      <span v-if="changed" id="new-session-reset-hint" class="visually-hidden">{{ t.sessionDialogs.newSession.resetHint }}</span>
      <button type="button" class="button quiet" @click="$emit('cancel')">{{ t.sessionDialogs.cancel }} <kbd>Esc</kbd></button>
      <button type="button" class="button primary start" :disabled="!ready" @click="submit">
        {{ t.sessionDialogs.newSession.start }} <kbd>{{ shortcut.label('Enter') }}</kbd>
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.new-session-dialog {
  width: min(640px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  box-sizing: border-box;
  padding: 0;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  overflow: auto;
}

.new-session-dialog[open] {
  display: flex;
  flex-direction: column;
}

.new-session-dialog::backdrop {
  background: var(--backdrop);
}

.dialog-heading,
.actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 7px;
  padding: 12px 16px;
}

.dialog-heading {
  border-bottom: 1px solid var(--line);
}

.fields {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 11px;
  padding: 14px 16px;
}

h1 {
  margin: 0;
  font-size: var(--text-l);
}

.ticket-preset p {
  margin: 0;
  overflow-wrap: anywhere;
}

.heading-text {
  min-width: 0;
}

.subtitle {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.ticket-preset {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.phase-explain {
  color: var(--text);
}

.ticket-path {
  display: flex;
  align-items: baseline;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}

.ticket-path :deep(svg) {
  flex: none;
  align-self: center;
}

.ticket-path code {
  font-family: var(--mono);
}

/* Ein Hinweis, kein Status: Amber gehört „braucht dich“. */
.linked-notice {
  color: var(--text);
}

.options {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

/* Die eingeklappte Wahl: eine Zeile, die sich wie ein Feld liest und aufklappt. */
.options-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-height: 34px;
  box-sizing: border-box;
  padding: 6px 8px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.options-summary:hover {
  border-color: var(--line-hover);
}

.options-summary:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.summary-values {
  min-width: 0;
  overflow-wrap: anywhere;
}

.summary-values.danger {
  color: var(--red);
  font-weight: 600;
}

.summary-toggle {
  margin-left: auto;
  color: var(--accent);
  font-size: var(--text-s);
}

.move-ticket {
  display: flex;
  align-items: center;
  gap: 8px;
}

.close {
  width: 30px;
  height: 30px;
  min-height: 0;
  padding: 0;
}

.failure {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}

.field {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 4px;
  min-width: 0;
}

.caption {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.caption small {
  font-weight: 400;
}

.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

fieldset {
  margin: 0;
  padding: 4px 9px 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

legend {
  padding: 0 4px;
}

.modes {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.modes label {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  min-height: 23px;
  padding: 2px 0;
  font-size: var(--text-s);
  cursor: pointer;
}

.mode {
  display: flex;
  flex-direction: column;
}

/* Zwischen Elementen mit Zeilenumbruch fällt das Leerzeichen weg. */
.mode-name > span {
  margin-left: 4px;
}

.mode-name code {
  margin-left: 4px;
  color: var(--muted);
  font: var(--text-s) var(--mono);
}

.mode-explanation {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

.reset {
  margin-right: auto;
}

.modes input {
  margin: 3px 0 0;
  accent-color: var(--accent);
}

.modes .danger {
  color: var(--red);
  font-weight: 600;
}

.danger input {
  accent-color: var(--red);
}

select,
textarea,
.new-session-dialog :deep(input[type='text']) {
  width: 100%;
  min-height: 34px;
  box-sizing: border-box;
  padding: 6px 8px;
  font: inherit;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

textarea {
  resize: vertical;
}

.actions {
  justify-content: flex-end;
  flex-wrap: wrap;
  border-top: 1px solid var(--line);
}
</style>
