<script setup lang="ts">
import type { StopQuestion } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'
import ModalDialog from './ModalDialog.vue'

/**
 * Die Rückfrage vor dem Beenden einer Session, in der Oberfläche statt als
 * Meldung des Systems. Jede Frage wird genau einmal beantwortet: Esc, ✕,
 * „Abbrechen“ und das Verschwinden des Dialogs zählen als Nein.
 */
const props = defineProps<{ question: StopQuestion }>()
const emit = defineEmits<{ answer: [confirmed: boolean] }>()
const t = useMessages()
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    required
    class="modal-dialog simple-dialog question-dialog stop-question"
    role="alertdialog"
    aria-labelledby="stop-question-title"
    aria-describedby="stop-question-detail"
    @close="emit('answer', false)"
  >
    <header class="dialog-heading">
      <h1 id="stop-question-title">{{ props.question.message }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="close"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <p id="stop-question-detail" class="detail">{{ props.question.detail }}</p>
    <!--
      Der Fokus liegt auf „Abbrechen“: Enter oder ein Tippen, das eigentlich dem
      Terminal galt, beendet nichts. „Beenden“ braucht einen Klick oder Tab.
    -->
    <div class="actions">
      <button type="button" class="button quiet cancel" autofocus @click="close">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button type="button" class="button danger confirm" @click="answer(() => emit('answer', true))">{{ t.sessionDialogs.stop.stop }}</button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf, Erklärung und Knopfleiste: `modal-dialog`, `simple-dialog` und `question-dialog` in styles/dialogs.css. */
.stop-question {
  width: min(430px, calc(100vw - 24px));
}
</style>
