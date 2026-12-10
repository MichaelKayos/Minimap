<script setup lang="ts">
import { computed, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import {
  type ClaudeDefaults,
  type Effort,
  type FolderList,
  type Model,
  type NewSessionRequest,
  type PermissionMode,
  type WorktreeForm
} from '../../../../shared/new-session'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { differsFromStandard, newSessionOptions } from '../../sessions/new-session-options'
import {
  isStartShortcut,
  optionSummary as summarize,
  startRequest,
  ticketLinkFor
} from '../../sessions/new-session-form'
import { readableError, type ReadableError } from '../../shell/readable-error'
import { shortcutsFor } from '../../shell/shortcuts'
import AppIcon from '../frame/AppIcon.vue'
import ErrorDetails from '../frame/ErrorDetails.vue'
import FolderSearch from '../explorer/FolderSearch.vue'
import ModalDialog from './ModalDialog.vue'
import TicketPreset from '../sessions/TicketPreset.vue'
import { reportError } from '../../shell/report-error'
import { useEnvironmentStore } from '../../stores/environment'
import { useStartupStore } from '../../stores/startup'
import { useWorktreesStore } from '../../stores/worktrees'
import {
  NEW_WORKTREE,
  NO_WORKTREE,
  dirtyWarning,
  worktreeField,
  worktreeRequest,
  type WorktreeChoice
} from '../../sessions/worktree-choice'
import type { DialogPreset, TicketLink } from '../../shell/dialog-preset'

/**
 * Der Dialog „Neue Session“, als Fenster über dem Raster. Mit `preset` für ein
 * Ticket vorbefüllt, oder nur mit dem Prompt einer Vorlage (Session ohne Feature).
 */
const props = defineProps<{ preset?: DialogPreset | undefined }>()
const emit = defineEmits<{ cancel: []; start: [request: NewSessionRequest, ticket?: TicketLink] }>()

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
const environments = useEnvironmentStore()
/**
 * Mit Ticket-Vorgabe zählen Ticket und Auftrag: Modell, Aufwand und Rechte
 * stehen eingeklappt in einer Zeile, die sich aufklappen lässt (workflow-board/38).
 * Mit einem Prompt aus einer Vorlage ohne Ticket bleiben sie offen.
 */
const optionsOpen = ref(!props.preset?.ticket)

const t = useMessages()
/** „Starten“ ist aus, solange Claude Code nicht bereit ist (app-rahmen/32). */
const startup = useStartupStore()
/**
 * Worktree (worktree-management/04): ab Werk keiner. Was zur Wahl steht, sagt
 * der Hauptprozess; die vorhandenen Worktrees kennt das Fenster schon.
 */
const worktreeChoice = ref<WorktreeChoice>(NO_WORKTREE)
const worktreeBase = ref('')
const worktreeInfo = ref<WorktreeForm>()
const worktrees = useWorktreesStore()
const field = computed(() => worktreeField(worktreeInfo.value, worktrees.worktrees))
const warnDirty = computed(() => dirtyWarning(worktreeChoice.value, worktreeInfo.value))
const newWorktree = computed(() => (worktreeChoice.value === NEW_WORKTREE ? worktreeInfo.value?.names : undefined))
/** Werte für `claude`, in jeder Sprache gleich; nur die Beschriftung folgt ihr. */
const options = computed(() => newSessionOptions(t.value, defaults.value))

// Die Einstellungen eines Projekts hängen am Startordner, der Effort auch am
// Model. Erst wenn die gemerkte Wahl da ist, steht beides fest.
watch([ready, () => input.folder, () => input.model], async ([isReady, folder, model], _previous, onCleanup) => {
  if (!isReady) return
  let outdated = false
  onCleanup(() => (outdated = true))
  defaults.value = {}
  const found = await api.newSession.claudeDefaults({ folder, model: model || undefined }).catch((error: unknown) => {
    reportError('Claude-Einstellungen lesen', error)
    return {}
  })
  if (!outdated) defaults.value = found
})

async function load(): Promise<void> {
  const [form, environment] = await Promise.all([api.newSession.form(), environments.load()])
  environmentName.value = environment?.name ?? ''
  input.folder = form.choices.folder
  input.model = form.choices.model ?? ''
  input.effort = form.choices.effort ?? ''
  input.permissionMode = form.choices.permissionMode ?? ''
  ready.value = true
}

onMounted(() => {
  load().catch((error: unknown) => (failure.value = readableError(error)))
  api.newSession
    .folders()
    .then((list) => (folders.value = list))
    .catch((error: unknown) => (failure.value = readableError(error)))
  api.newSession
    .worktreeForm({ ticket: props.preset?.ticket?.path })
    .then((form) => {
      worktreeInfo.value = form
      worktreeBase.value = form.base ?? ''
    })
    .catch((error: unknown) => reportError('Worktrees für den Dialog lesen', error))
})

/** Die eingeklappte Zeile: je Einstellung Name und Wahl, „Modell Standard“. */
const optionSummary = computed(() => summarize(options.value, input, t.value.sessionDialogs.newSession.standardShort))
const summaryLabels = computed(() => t.value.sessionDialogs.newSession.summaryLabels)
const summaryToggle = computed(() =>
  optionsOpen.value ? t.value.sessionDialogs.newSession.collapse : t.value.sessionDialogs.newSession.change
)
/** Die gewählte Berechtigung mit ihrer Erklärung für die Zeile unter der Auswahl. */
const pickedMode = computed(() => options.value.permissionModes.find((option) => option.value === input.permissionMode))
/** „Alles erlauben“ bleibt auch eingeklappt rot sichtbar. */
const bypass = computed(() => input.permissionMode === 'bypassPermissions')

/** Weicht die Wahl im Dialog vom Standard ab, lässt sie sich zurücksetzen (U10). */
const changed = computed(() =>
  differsFromStandard({
    folder: input.folder,
    model: input.model || undefined,
    effort: input.effort || undefined,
    permissionMode: input.permissionMode || undefined
  })
)

/** Zurück auf „Standard“, auch für den Schnellstart: Die gemerkte Wahl ist vergessen. */
async function reset(): Promise<void> {
  input.folder = ''
  input.model = ''
  input.effort = ''
  input.permissionMode = ''
  await api.newSession.resetChoices().catch((error: unknown) => (failure.value = readableError(error)))
}

function submit(): void {
  if (!ready.value || startup.sessionBlock || !folderSearch.value?.settle()) return
  const worktree = worktreeRequest(
    worktreeChoice.value,
    worktreeInfo.value,
    worktreeBase.value,
    props.preset?.ticket?.path
  )
  emit(
    'start',
    { ...startRequest(input), ...(worktree && { worktree }) },
    ticketLinkFor(props.preset, moveTicket.value)
  )
}

function keydown(event: KeyboardEvent): void {
  const { matches, start } = isStartShortcut(event, shortcut.modifier)
  if (!matches) return
  event.preventDefault()
  if (start) submit()
}
</script>

<template>
  <!--
    Ein modales <dialog>: Das Raster dahinter ist so lange nicht bedienbar.
    Esc löst „cancel“ aus. Schließt der Browser ohne dieses Ereignis, zählt
    „close“. Ein Klick daneben schließt nicht, sonst ginge der Text verloren.
  -->
  <ModalDialog
    class="modal-dialog form-dialog new-session-dialog"
    aria-labelledby="new-session-title"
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
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="$emit('cancel')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div class="fields">
      <TicketPreset v-if="preset?.ticket" :ticket="preset.ticket" />
      <div v-if="failure" class="failure" role="alert">
        {{ failure.text }}
        <ErrorDetails :error="failure" />
      </div>

      <!-- Immer: erst Name und Auftrag, dann ein Trenner, dann Modell, Rechte und zuletzt der Startordner. -->
      <label class="field">
        <span class="caption"
          >{{ t.sessionDialogs.newSession.name }} <small>{{ t.sessionDialogs.newSession.optional }}</small></span
        >
        <input v-model="input.name" type="text" autocomplete="off" />
      </label>

      <label class="field">
        <span class="caption"
          >{{ t.sessionDialogs.newSession.prompt }} <small>{{ t.sessionDialogs.newSession.optional }}</small></span
        >
        <textarea v-model="input.prompt" :rows="preset ? 9 : 4" autofocus></textarea>
      </label>

      <!-- Nur wenn die Session das Ticket nach rechts bringt (`sessionMove`). -->
      <label v-if="preset?.ticket?.moveTo" class="move-ticket">
        <input v-model="moveTicket" type="checkbox" />
        {{ t.workflow.start.move(preset.ticket.moveTo.title) }}
      </label>

      <hr class="divider" />

      <button
        v-if="preset?.ticket"
        type="button"
        class="options-summary"
        aria-controls="new-session-options"
        :aria-expanded="optionsOpen"
        @click="optionsOpen = !optionsOpen"
      >
        <span
          v-for="item in optionSummary"
          :key="item.key"
          class="summary-item"
          :class="{ danger: item.key === 'permissionMode' && bypass }"
        >
          <!-- Die Leerzeichen trennen Name und Wahl im Text des Knopfs; im Flex-Layout sind sie unsichtbar. -->
          <span class="caption">{{ summaryLabels[item.key] }}</span> <span class="summary-value">{{ item.value }}</span
          >{{ ' ' }}</span
        >
        <span class="summary-toggle">{{ summaryToggle }}</span>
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

        <!-- Eine Zeile über die ganze Breite; was die Wahl tut, steht darunter, „Alles erlauben“ in Rot. -->
        <label class="field">
          <span class="caption">{{ t.sessionDialogs.newSession.permissionMode }}</span>
          <select v-model="input.permissionMode" aria-describedby="permission-mode-note">
            <option v-for="option in options.permissionModes" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
          <small v-if="pickedMode?.value" id="permission-mode-note" class="mode-note" :class="{ danger: bypass }">
            <code>{{ pickedMode.value }}</code>
            {{ pickedMode.explanation }}
            <template v-if="pickedMode.warning">{{ pickedMode.warning }}.</template>
          </small>
        </label>
      </div>

      <div class="field">
        <span class="caption">{{ t.sessionDialogs.newSession.folder }}</span>
        <FolderSearch ref="folderSearch" v-model="input.folder" :list="folders" :environment-name="environmentName" />
      </div>

      <!-- Unter dem Startordner: wo die Session arbeitet; ohne Git aus, mit dem Grund als Wort. -->
      <label class="field">
        <span class="caption">{{ t.sessionDialogs.newSession.worktree.label }}</span>
        <select
          v-model="worktreeChoice"
          class="worktree-choice"
          :disabled="!worktreeInfo || !!field.unavailable"
          :aria-describedby="warnDirty ? 'worktree-dirty' : undefined"
        >
          <option v-if="field.unavailable" :value="NO_WORKTREE">{{ field.unavailable }}</option>
          <template v-else>
            <option :value="NO_WORKTREE">{{ t.sessionDialogs.newSession.worktree.none }}</option>
            <option :value="NEW_WORKTREE" :disabled="!field.canCreate">
              {{ t.sessionDialogs.newSession.worktree.new }}
            </option>
            <optgroup v-if="field.existing.length" :label="t.sessionDialogs.newSession.worktree.existing">
              <option v-for="option in field.existing" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </optgroup>
          </template>
        </select>
        <small v-if="warnDirty" id="worktree-dirty" class="mode-note danger worktree-dirty">
          {{ t.sessionDialogs.newSession.worktree.dirty }}
        </small>
      </label>

      <template v-if="newWorktree && worktreeInfo">
        <label class="field">
          <span class="caption">{{ t.sessionDialogs.newSession.worktree.base }}</span>
          <select v-model="worktreeBase" class="worktree-base">
            <option v-for="base in worktreeInfo.bases" :key="base" :value="base">{{ base }}</option>
          </select>
        </label>
        <label class="field">
          <span class="caption">{{ t.sessionDialogs.newSession.worktree.branch }}</span>
          <input
            type="text"
            class="worktree-branch"
            :value="newWorktree.branch"
            readonly
            aria-describedby="worktree-path"
          />
          <small id="worktree-path" class="mode-note"><code class="worktree-path">{{ newWorktree.path }}</code></small>
        </label>
      </template>
    </div>

    <div class="actions">
      <template v-if="changed">
        <button
          type="button"
          class="button quiet reset"
          :title="t.sessionDialogs.newSession.resetHint"
          aria-describedby="new-session-reset-hint"
          @click="reset"
        >
          {{ t.sessionDialogs.newSession.reset }}
        </button>
        <span id="new-session-reset-hint" class="visually-hidden">{{ t.sessionDialogs.newSession.resetHint }}</span>
      </template>
      <button type="button" class="button quiet" @click="$emit('cancel')">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button
        type="button"
        class="button primary start"
        :disabled="!ready || !!startup.sessionBlock"
        :title="startup.sessionBlockText"
        @click="submit"
      >
        {{ t.sessionDialogs.newSession.start }} <kbd>{{ shortcut.label('Enter') }}</kbd>
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` in styles/dialogs.css; Felder: `form-dialog` in styles/forms.css. */
.new-session-dialog {
  width: min(640px, calc(100vw - 24px));
  overflow: auto;
}

.new-session-dialog[open] {
  display: flex;
  flex-direction: column;
}

.fields {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 11px;
  padding: 14px 16px;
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
  gap: 2px 18px;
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
  outline-offset: 1px;
}

/* Je Einstellung Name und Wahl nebeneinander: „Modell Standard“. */
.summary-item {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.summary-item.danger .summary-value {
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

.failure {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}

.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.divider {
  width: 100%;
  margin: 3px 0;
  border: 0;
  border-top: 1px solid var(--line);
}

.mode-note {
  color: var(--muted);
  font-size: var(--text-s);
}

.mode-note code {
  margin-right: 4px;
  font: var(--text-s) var(--mono);
}

.mode-note.danger {
  color: var(--red);
  font-weight: 600;
}

.reset {
  margin-right: auto;
}

/* Branch und Ort eines neuen Worktrees in Mono, wie im Reiter „Worktrees“. */
.worktree-branch {
  font-family: var(--mono);
}

.worktree-path {
  overflow-wrap: anywhere;
}

/* Aussehen der Felder: styles/fields.css. */
select,
textarea,
.new-session-dialog :deep(input[type='text']) {
  width: 100%;
}

.actions {
  flex-wrap: wrap;
}
</style>
