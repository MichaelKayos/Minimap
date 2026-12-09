<script setup lang="ts">
import type { QuitChoice, QuitQuestion } from '../../../../shared/contract/app'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'
import ModalDialog from './ModalDialog.vue'

/**
 * Die Rückfrage beim Beenden der App, solange Sessions laufen (app-rahmen/27),
 * in der Oberfläche statt als Meldung des Systems. Die Texte kommen vom
 * Hauptprozess. Jede Frage wird genau einmal beantwortet: Esc, ✕, „Abbrechen“
 * und das Verschwinden des Dialogs brechen ab.
 */
const props = defineProps<{ question: QuitQuestion }>()
const emit = defineEmits<{ answer: [requestId: number, choice: QuitChoice] }>()
const t = useMessages()

const reply = (choice: QuitChoice): void => emit('answer', props.question.requestId, choice)
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    required
    class="modal-dialog simple-dialog question-dialog quit-question"
    role="alertdialog"
    aria-labelledby="quit-question-title"
    aria-describedby="quit-question-detail"
    @close="reply('cancel')"
  >
    <header class="dialog-heading">
      <h1 id="quit-question-title">{{ props.question.message }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="close"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <p id="quit-question-detail" class="detail">{{ props.question.detail }}</p>
    <!--
      Vorgewählt ist, was nichts beendet: Enter lässt die Sessions im
      Hintergrund weiterlaufen. Das Beenden steht abgesetzt links.
    -->
    <div class="actions">
      <button type="button" class="button danger stop" @click="answer(() => reply('stop'))">{{ props.question.stop }}</button>
      <button type="button" class="button quiet cancel" @click="close">
        {{ props.question.cancel }} <kbd>Esc</kbd>
      </button>
      <button type="button" class="button primary keep" autofocus @click="answer(() => reply('keep'))">
        {{ props.question.keep }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf, Erklärung und Knopfleiste: `modal-dialog`, `simple-dialog` und `question-dialog` in styles/dialogs.css. */
.quit-question {
  /* Breiter als 528px: Die drei langen Antworten passen so auf eine Zeile. */
  width: min(640px, calc(100vw - 24px));
}

/* Bei schmalem Fenster umbrechen statt abschneiden. */
.actions {
  flex-wrap: wrap;
}

.stop {
  margin-inline-end: auto;
}
</style>
