<script setup lang="ts">
/**
 * Der Rahmen der Dialoge des Workflows: modal, Fokus auf das erste Feld.
 * Tastatur wie in „Neue Session“: Esc bricht ab, Strg/Cmd+Enter bestätigt aus
 * jedem Feld, Enter allein bestätigt nie. Kopf und Fuß bleiben stehen, nur
 * die Felder scrollen. Gebaut auf `ModalDialog` (technik/137); mit `once` eine
 * Rückfrage, die genau einmal beantwortet wird, auch über „Bestätigen“.
 */
import { onMounted, useId, useTemplateRef } from 'vue'
import { appShortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'
import ModalDialog from '../dialogs/ModalDialog.vue'
import { dialogKey, type DialogKeyEvent } from './dialog-keys'

const props = defineProps<{
  title: string
  wide?: boolean
  /** Läuft das Schreiben, bricht Esc nicht scheinbar ab: Es liefe im Hintergrund weiter. */
  busy?: boolean
  /** Eine Rückfrage: Abbrechen, Bestätigen und `answer` zählen zusammen nur einmal (siehe `ModalDialog`). */
  once?: boolean
}>()
const emit = defineEmits<{ close: []; submit: [] }>()
defineSlots<{
  default(): unknown
  /** `keys` für die Tastenhinweise im Fuß: `<kbd>{{ keys.cancel }}</kbd>`, `<kbd>{{ keys.submit }}</kbd>`. */
  actions(props: { keys: { cancel: string; submit: string }; answer: (run: () => void) => void }): unknown
}>()

const form = useTemplateRef('form')
const t = useMessages()
const keys = { cancel: 'Esc', submit: appShortcut.label('Enter') }
// Eigene ID je Dialog: Die Auswahl der Vorlagen liegt über einem anderen (session-templates/05).
const titleId = useId()

// `ModalDialog` hat ihn beim Einhängen schon geöffnet: Kinder zuerst.
onMounted(() => form.value?.querySelector<HTMLElement>('[autofocus], input, select, textarea')?.focus())

/** Bestätigen: in einer Rückfrage nur, wenn noch nicht geantwortet wurde. */
function submit(answer: (run: () => void) => void): void {
  if (props.once) answer(() => emit('submit'))
  else emit('submit')
}

const pick = ({ key, ctrlKey, metaKey, repeat, isComposing }: KeyboardEvent): Omit<DialogKeyEvent, 'target'> =>
  ({ key, ctrlKey, metaKey, repeat, isComposing })

function keydown(event: KeyboardEvent): void {
  const target = event.target instanceof Element ? event.target : null
  const action = dialogKey({ ...pick(event), target }, appShortcut.modifier, props.busy)
  if (action === 'pass') return
  event.preventDefault()
  if (action !== 'submit') return
  // Wie ein Klick auf den Knopf: Ist er gesperrt, geschieht nichts.
  const submit = form.value?.querySelector<HTMLButtonElement>('button[type="submit"]')
  if (submit && !submit.disabled) form.value?.requestSubmit(submit)
}
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    class="modal-dialog workflow-dialog"
    :class="{ wide }"
    :aria-labelledby="titleId"
    :busy="busy"
    :once="once"
    @close="emit('close')"
    @keydown="keydown"
  >
    <form ref="form" :aria-busy="busy || undefined" @submit.prevent="submit(answer)">
      <header class="dialog-heading">
        <h1 :id="titleId">{{ title }}</h1>
        <button type="button" class="button quiet close" :disabled="busy" :aria-label="t.sessionDialogs.closeDialog" @click="close">
          <AppIcon name="close" />
        </button>
      </header>
      <div class="fields"><slot /></div>
      <div class="dialog-actions"><slot name="actions" :keys="keys" :answer="answer" /></div>
    </form>
  </ModalDialog>
</template>

<style>
/*
 * Felder und Symbolknöpfe der Dialoge: hier, nicht in `WorkflowView`. Das Board
 * lädt erst beim Öffnen; ein Dialog aus dem Raster stünde sonst ohne sie da.
 */
.workflow-dialog .icon-button {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  color: var(--muted);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.workflow-dialog .icon-button:hover:not(:disabled) {
  color: var(--text);
  background: var(--hover);
}

.workflow-dialog .icon-button:disabled {
  opacity: 0.4;
  cursor: default;
}

/* Eingabefelder wie im Dialog „Neue Session“, statt der Browser-Vorgabe. */
.workflow-dialog :is(input:not([type='checkbox'], [type='radio']), select, textarea) {
  min-height: 34px;
  box-sizing: border-box;
  padding: 6px 8px;
  font: inherit;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.workflow-dialog :is(input, select, textarea)::placeholder {
  color: var(--muted);
}

.workflow-dialog :is(input, select, textarea):disabled {
  opacity: 0.6;
}

.workflow-dialog :is(input, select, textarea)[aria-invalid='true'] {
  border-color: var(--red);
}

.workflow-dialog textarea {
  resize: vertical;
}

.workflow-dialog :is(input[type='checkbox'], input[type='radio']) {
  accent-color: var(--accent);
}

/* Rahmen und Schleier: `modal-dialog` in styles/dialogs.css. */
.workflow-dialog {
  width: min(528px, calc(100vw - 24px));
  overflow: hidden;
}

.workflow-dialog.wide {
  width: min(620px, calc(100vw - 24px));
}

/* Kopf und Fuß stehen, nur die Felder scrollen: Die Knöpfe bleiben erreichbar. */
.workflow-dialog[open] {
  display: flex;
  flex-direction: column;
}

.workflow-dialog > form {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.workflow-dialog .dialog-heading,
.workflow-dialog .dialog-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 16px;
}

.workflow-dialog .dialog-heading {
  border-bottom: 1px solid var(--line);
}

.workflow-dialog .dialog-actions {
  flex-wrap: wrap;
  justify-content: flex-end;
  border-top: 1px solid var(--line);
}

.workflow-dialog .dialog-heading .close {
  width: 30px;
  height: 30px;
  min-height: 0;
  padding: 0;
}

.workflow-dialog h1 {
  margin: 0;
  font-size: var(--text-l);
}

.workflow-dialog h2 {
  margin: 6px 0 0;
  font-size: var(--text-m);
}

.workflow-dialog .fields {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 11px;
  min-height: 0;
  padding: 14px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.workflow-dialog .field {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 4px;
}

/* Beschriftungen wie in „Neue Session“: 600, „optional“ leise dahinter. */
.workflow-dialog .caption {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.workflow-dialog .caption small {
  font-weight: 400;
}

.workflow-dialog .hint,
.workflow-dialog small {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.workflow-dialog .path {
  margin: 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.workflow-dialog .error {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}

/* Ein Satz links im Fuß, etwa was den Knopf noch sperrt. */
.workflow-dialog .dialog-note {
  flex: 1 1 12em;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Ein Fehler mit einem Ausweg: Text, dahinter leise „Erneut versuchen“. */
.workflow-dialog .error-row {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
}

.workflow-dialog .error-row .error {
  flex: 1 1 16em;
}

.workflow-dialog .toggle {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
}
</style>
