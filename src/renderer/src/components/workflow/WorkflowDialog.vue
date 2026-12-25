<script setup lang="ts">
/**
 * Der Rahmen der Dialoge des Workflows: modal, Fokus auf das erste Feld.
 * Tastatur wie in „Neue Session“: Esc bricht ab, Strg/Cmd+Enter bestätigt aus
 * jedem Feld, Enter allein bestätigt nie. Kopf und Fuß bleiben stehen, nur
 * die Felder scrollen. Gebaut auf `ModalDialog` (user-interface/03); mit `once` eine
 * Rückfrage, die genau einmal beantwortet wird, auch über „Bestätigen“.
 */
import { onMounted, useId, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import { dialogShortcuts, submitOnShortcut } from '../../workflow/dialog-shortcut'

const props = withDefaults(
  defineProps<{
    title: string
    wide?: boolean
    /** Läuft das Schreiben, bricht Esc nicht scheinbar ab: Es liefe im Hintergrund weiter. */
    busy?: boolean
    /** Eine Rückfrage: Abbrechen, Bestätigen und `answer` zählen zusammen nur einmal (siehe `ModalDialog`). */
    once?: boolean
    /**
     * Ein Druck auf einen Knopf nimmt dem Feld nicht den Fokus. Für Dialoge, die mit der offenen Liste eines Suchfelds
     * wachsen: Sonst ginge sie mit dem Druck zu, der Dialog schrumpfte, und der Klick ginge daneben.
     */
    keepFocus?: boolean
    /**
     * Wie in `ModalDialog`: Ohne Angabe geht der Fokus an den Auslöser zurück. Die Vorgabe steht auch hier, denn aus
     * einer fehlenden Angabe macht Vue `false`, und das reichte dieser Rahmen sonst weiter.
     */
    returnFocus?: boolean
  }>(),
  { returnFocus: true }
)
const emit = defineEmits<{ close: []; submit: [] }>()
defineSlots<{
  default(): unknown
  /** `keys` für die Tastenhinweise im Fuß: `<kbd>{{ keys.cancel }}</kbd>`, `<kbd>{{ keys.submit }}</kbd>`. */
  actions(props: { keys: { cancel: string; submit: string }; answer: (run: () => void) => void }): unknown
}>()

const form = useTemplateRef('form')
const t = useMessages()
const keys = dialogShortcuts()
// Eigene ID je Dialog: Die Auswahl der Vorlagen liegt über einem anderen (session-templates/05).
const titleId = useId()

// `ModalDialog` hat ihn beim Einhängen schon geöffnet: Kinder zuerst.
onMounted(() => form.value?.querySelector<HTMLElement>('[autofocus], input, select, textarea')?.focus())

/** Bestätigen: in einer Rückfrage nur, wenn noch nicht geantwortet wurde. */
function submit(answer: (run: () => void) => void): void {
  if (props.once) answer(() => emit('submit'))
  else emit('submit')
}

function pressed(event: MouseEvent): void {
  if (props.keepFocus && event.target instanceof Element && event.target.closest('button')) event.preventDefault()
}

function keydown(event: KeyboardEvent): void {
  submitOnShortcut(event, form.value, props.busy)
}
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    class="modal-dialog workflow-dialog form-dialog"
    :class="{ wide }"
    :aria-labelledby="titleId"
    :busy="busy"
    :once="once"
    :return-focus="returnFocus"
    @close="emit('close')"
    @keydown="keydown"
  >
    <form ref="form" :aria-busy="busy || undefined" @submit.prevent="submit(answer)" @mousedown="pressed">
      <header class="dialog-heading">
        <h1 :id="titleId">{{ title }}</h1>
        <button
          type="button"
          class="button quiet close"
          :disabled="busy"
          :aria-label="t.sessionDialogs.closeDialog"
          @click="close"
        >
          <AppIcon name="close" />
        </button>
      </header>
      <div class="fields"><slot /></div>
      <div class="dialog-actions"><slot name="actions" :keys="keys" :answer="answer" /></div>
    </form>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` in styles/dialogs.css; die Felder darin: `form-dialog` in styles/forms.css. */
:where(.workflow-dialog) {
  width: min(528px, calc(100vw - 24px));
  overflow: hidden;
}

:where(.workflow-dialog).wide {
  width: min(620px, calc(100vw - 24px));
}

/* Kopf und Fuß stehen, nur die Felder scrollen: Die Knöpfe bleiben erreichbar. */
:where(.workflow-dialog)[open] {
  display: flex;
  flex-direction: column;
}

:where(.workflow-dialog) > form {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

:where(.workflow-dialog) .fields {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 11px;
  min-height: 0;
  padding: 14px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
</style>
