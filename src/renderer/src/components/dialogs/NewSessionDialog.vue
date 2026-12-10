<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue'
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
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { differsFromStandard, newSessionOptions } from '../../sessions/new-session-options'
import {
  isStartShortcut,
  optionSummary as summarize,
  startRequest,
  ticketLinkFor
} from '../../sessions/new-session-form'
import { readableError, type ReadableError } from '../../errors/readable-error'
import { shortcutsFor } from '../../menus/shortcuts'
import AppIcon from '../ui/AppIcon.vue'
import ErrorDetails from '../ui/ErrorDetails.vue'
import FolderSearch from '../search/FolderSearch.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import LinkSearch from '../sessions/LinkSearch.vue'
import TicketPreset from '../sessions/TicketPreset.vue'
import { reportError } from '../../errors/report-error'
import { useEnvironmentStore } from '../../stores/environment'
import { useNewSessionStore } from '../../stores/new-session'
import { useStartupStore } from '../../stores/startup'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { anyLinkable } from '../../workflow/link-ticket'
import { NO_WORKTREE, worktreeNote, worktreeRequest, type WorktreeChoice } from '../../sessions/worktree-choice'
import { placeWorktreeParagraph, type ParagraphState } from '../../../../shared/git/worktree-agent'
import { useWorktreesStore } from '../../stores/worktrees'
import NewSessionWorktree from './NewSessionWorktree.vue'
import { isFeatureLink, presetSubject, type DialogPreset, type SessionLink } from '../../sessions/dialog-preset'

/**
 * Der Dialog „Neue Session“, als Fenster über dem Raster. Mit `preset` für ein
 * Ticket vorbefüllt, oder nur mit dem Prompt einer Vorlage (Session ohne Feature).
 */
const props = defineProps<{ preset?: DialogPreset | undefined }>()
const emit = defineEmits<{ cancel: []; start: [request: NewSessionRequest, ticket?: SessionLink] }>()

const folderSearch = useTemplateRef('folderSearch')
const linkSearch = useTemplateRef('linkSearch')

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
/** „Verknüpfen mit“ ohne Ticket-Vorgabe (sessions/60); aus dem Board eines Features steht es schon da. */
const link = ref<SessionLink | undefined>(props.preset?.ticket ? undefined : props.preset?.link)
const board = useWorkflowStateStore()
const linkField = computed(() => !props.preset?.ticket && anyLinkable(board.features))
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
 * Worktree (worktree-management/04): Vorausgewählt ist, was der Schalter am
 * Einstieg zeigt (worktree-management/05): der Worktree des Tickets, sonst des
 * Features, sonst nach der Voreinstellung ein neuer oder keiner. Was zur Wahl
 * steht, sagt der Hauptprozess; die vorhandenen Worktrees kennt das Fenster schon.
 */
const subject = presetSubject(props.preset)
const worktrees = useWorktreesStore()
// Ein Start, der nur mit einem Ticket verknüpft (`link`, etwa nach „Neues Feature“), bleibt im Ordner: Das neue
// Feature ist noch nicht committet. Aus der Ansicht eines Worktrees ist er gewählt.
const onlyLinksTicket = !!props.preset?.link && !isFeatureLink(props.preset.link)
const worktreeChoice = ref<WorktreeChoice>(
  props.preset?.worktree ??
    (onlyLinksTicket ? NO_WORKTREE : worktrees.choiceFor(subject, board.config?.worktreeDefault ?? false))
)
const worktreeBase = ref('')
const worktreeInfo = ref<WorktreeForm>()
/**
 * Der Absatz für den Agenten (worktree-management/07) steht sichtbar am Ende
 * der ersten Nachricht und lässt sich dort bearbeiten. Wechselt der Worktree,
 * tauscht der Dialog ihn aus, solange der Nutzer ihn nicht geändert hat.
 */
const paragraph = shallowRef<ParagraphState>({ kind: 'none' })
const note = computed(() =>
  worktreeNote(
    worktreeChoice.value,
    worktreeInfo.value,
    worktreeBase.value,
    worktrees.worktrees,
    props.preset?.ticket?.path,
    currentLanguage()
  )
)
watch(note, (next) => {
  const placed = placeWorktreeParagraph(input.prompt, paragraph.value, next)
  input.prompt = placed.text
  paragraph.value = placed.state
})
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
    .worktreeForm(subject)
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
  await useNewSessionStore()
    .resetChoices()
    .catch((error: unknown) => (failure.value = readableError(error)))
}

function submit(): void {
  if (!ready.value || startup.sessionBlock || !folderSearch.value?.settle() || linkSearch.value?.settle() === false) {
    return
  }
  const worktree = worktreeRequest(worktreeChoice.value, worktreeInfo.value, worktreeBase.value, subject)
  emit(
    'start',
    { ...startRequest(input), ...(worktree && { worktree }) },
    ticketLinkFor(props.preset, moveTicket.value, link.value)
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

      <div v-if="linkField" class="field">
        <span class="caption"
          >{{ t.sessionDialogs.newSession.link }} <small>{{ t.sessionDialogs.newSession.optional }}</small></span
        >
        <LinkSearch ref="linkSearch" v-model="link" />
      </div>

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

      <!-- Unter dem Startordner: wo die Session arbeitet (worktree-management/04). -->
      <NewSessionWorktree v-model:choice="worktreeChoice" v-model:base="worktreeBase" :info="worktreeInfo" />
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
