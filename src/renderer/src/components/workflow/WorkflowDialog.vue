<script setup lang="ts">
/**
 * Der Rahmen der Dialoge des Workflows: modal, Fokus auf das erste Feld.
 * Tastatur wie in „Neue Session“: Esc bricht ab, Strg/Cmd+Enter bestätigt aus
 * jedem Feld, Enter allein bestätigt nie. Kopf und Fuß bleiben stehen, nur
 * die Felder scrollen.
 */
import { onMounted, useId, useTemplateRef } from 'vue'
import { appShortcut } from '../../app/shortcut'
import { useMessages } from '../../i18n'
import AppIcon from '../AppIcon.vue'
import { dialogKey, type DialogKeyEvent } from './dialog-keys'

const props = defineProps<{
  title: string
  wide?: boolean
  /** Läuft das Schreiben, bricht Esc nicht scheinbar ab: Es liefe im Hintergrund weiter. */
  busy?: boolean
}>()
const emit = defineEmits<{ close: []; submit: [] }>()
defineSlots<{
  default(): unknown
  /** `keys` für die Tastenhinweise im Fuß: `<kbd>{{ keys.cancel }}</kbd>`, `<kbd>{{ keys.submit }}</kbd>`. */
  actions(props: { keys: { cancel: string; submit: string } }): unknown
}>()

const dialog = useTemplateRef('dialog')
const form = useTemplateRef('form')
const t = useMessages()
const keys = { cancel: 'Esc', submit: appShortcut.label('Enter') }
// Eigene ID je Dialog: Die Auswahl der Vorlagen liegt über einem anderen (session-templates/05).
const titleId = useId()

onMounted(() => {
  dialog.value?.showModal()
  dialog.value?.querySelector<HTMLElement>('[autofocus], input, select, textarea')?.focus()
})

function cancel(): void {
  if (!props.busy) emit('close')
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
  <dialog
    ref="dialog"
    class="workflow-dialog"
    :class="{ wide }"
    :aria-labelledby="titleId"
    @cancel.prevent="cancel"
    @close="emit('close')"
    @keydown="keydown"
  >
    <form ref="form" :aria-busy="busy || undefined" @submit.prevent="emit('submit')">
      <header class="dialog-heading">
        <h1 :id="titleId">{{ title }}</h1>
        <button type="button" class="button quiet close" :disabled="busy" :aria-label="t.sessionDialogs.closeDialog" @click="cancel">
          <AppIcon name="close" />
        </button>
      </header>
      <div class="fields"><slot /></div>
      <div class="dialog-actions"><slot name="actions" :keys="keys" /></div>
    </form>
  </dialog>
</template>

<style>
.workflow-dialog {
  width: min(528px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  box-sizing: border-box;
  padding: 0;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  overflow: hidden;
}

.workflow-dialog.wide {
  width: min(620px, calc(100vw - 24px));
}

.workflow-dialog::backdrop {
  background: var(--backdrop);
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
